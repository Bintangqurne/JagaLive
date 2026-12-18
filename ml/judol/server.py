#!/usr/bin/env python3
"""Layanan prediksi judol untuk JagaLive (model IndoBERTweet hasil latih di Social-Mesh).

  python server.py [--model ./model] [--port 8765]

  GET  /health    {ok, model, device, targets, thresholds, usable, metrics, tts}
  POST /predict   {"texts": ["komentar 1", ...]}  ->  {"results": [{"scores": {...}, "flags": {...}}, ...]}
  POST /tts       {"text": "kalimat"}  ->  audio/wav (suara Bahasa Indonesia, model facebook/mms-tts-ind di ./tts-model)

TTS opsional: aktif bila folder tts-model ada (--tts-model atau JUDOL_TTS_DIR). Lisensi model MMS-TTS CC-BY-NC 4.0
(non-komersial). Angka sebaiknya sudah diubah menjadi kata oleh pemanggil; kosakata model tidak memuat semua digit.

Server HTTP bawaan Python di sekitar model. Hanya mendengarkan di 127.0.0.1: web JagaLive memanggilnya dari sisi server, jadi tidak ada yang
terbuka ke jaringan. Satu permintaan dilayani sekali jalan (GPU dipakai bersama). Teks dinormalkan persis seperti saat latih
(NFKC, URL -> <url>, @mention -> @user), jadi hasilnya cocok dengan angka di config.json.
"""

import argparse
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import os
from pathlib import Path
import re
import threading
import unicodedata
import wave

import numpy as np
import torch
from transformers import AutoConfig, AutoModel, AutoTokenizer, VitsModel

HERE = Path(__file__).resolve().parent
MAX_TEXTS, MAX_CHARS, MAX_LEN, BATCH = 500, 2_000, 128, 64
URL = re.compile(r"https?://\S+|www\.\S+")
MENTION = re.compile(r"@[\w.]+")


def normalise(text):
    text = unicodedata.normalize("NFKC", MENTION.sub("@user", text or ""))
    return " ".join(URL.sub(" <url> ", text).split())


class Classifier(torch.nn.Module):
    def __init__(self, base_config, n_labels):
        super().__init__()
        self.encoder = AutoModel.from_config(base_config)
        self.dropout = torch.nn.Dropout(0.1)
        self.head = torch.nn.Linear(self.encoder.config.hidden_size, n_labels)

    def forward(self, **batch):
        return self.head(self.dropout(self.encoder(**batch).last_hidden_state[:, 0]))


class Detector:
    def __init__(self, model_dir):
        self.dir = model_dir
        self.config = json.loads((model_dir / "config.json").read_text(encoding="utf-8"))
        self.targets = self.config["targets"]
        self.thresholds = {t: self.config["transformer"][t]["ambang"] for t in self.targets}
        self.usable = {t: self.config["transformer"][t]["memenuhi_presisi"] for t in self.targets}
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        base = model_dir / "base"
        model = Classifier(AutoConfig.from_pretrained(base if base.exists() else self.config["model"]), len(self.targets))
        model.load_state_dict(torch.load(model_dir / "weights.pt", map_location="cpu"))
        self.model = model.to(self.device).eval()
        if self.device.type == "cuda":
            self.model = self.model.half()
        self.tokenizer = AutoTokenizer.from_pretrained(model_dir)
        self.lock = threading.Lock()

    def predict(self, texts):
        cleaned = [normalise(t)[:MAX_CHARS] for t in texts]
        order = np.argsort([len(t) for t in cleaned])  # panjang serupa bersama: padding lebih sedikit
        scores = np.zeros((len(cleaned), len(self.targets)), dtype=np.float32)
        with self.lock, torch.no_grad():
            for start in range(0, len(cleaned), BATCH):
                index = order[start:start + BATCH]
                batch = self.tokenizer([cleaned[i] for i in index], truncation=True, max_length=MAX_LEN, padding=True, return_tensors="pt")
                logits = self.model(**{k: v.to(self.device) for k, v in batch.items()})
                scores[index] = torch.sigmoid(logits.float()).cpu().numpy()
        return [{"scores": {t: round(float(scores[n, i]), 4) for i, t in enumerate(self.targets)},
                 "flags": {t: bool(scores[n, i] >= self.thresholds[t]) for i, t in enumerate(self.targets)}} for n in range(len(cleaned))]

    def health(self):
        return {"ok": True, "model": str(self.dir), "device": str(self.device), "targets": self.targets, "thresholds": self.thresholds,
                "usable": self.usable, "metrics": {t: {k: self.config["transformer"][t][k] for k in ("precision", "recall", "f1", "sebenarnya")}
                                                   for t in self.targets}}


MAX_TTS_CHARS = 400


class Speaker:
    """Text-to-speech Bahasa Indonesia (VITS MMS-TTS). Satu sintesis sekali jalan; hasil dalam WAV 16-bit mono."""

    def __init__(self, model_dir):
        self.dir = model_dir
        self.tokenizer = AutoTokenizer.from_pretrained(model_dir)
        self.model = VitsModel.from_pretrained(model_dir).eval()
        self.rate = self.model.config.sampling_rate
        self.lock = threading.Lock()

    def wav(self, text):
        text = " ".join(unicodedata.normalize("NFKC", text).split())[:MAX_TTS_CHARS]
        inputs = self.tokenizer(text, return_tensors="pt")
        if inputs["input_ids"].shape[-1] == 0:
            raise ValueError("text has no speakable characters")
        with self.lock, torch.no_grad():
            torch.manual_seed(0)  # suara konsisten untuk teks yang sama
            audio = self.model(**inputs).waveform[0]
        pcm = (audio.clamp(-1, 1) * 32767).to(torch.int16).numpy().tobytes()
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as out:
            out.setnchannels(1)
            out.setsampwidth(2)
            out.setframerate(self.rate)
            out.writeframes(pcm)
        return buffer.getvalue()


def make_handler(detector, speaker=None, token=None):
    """`token`: bila diisi (JUDOL_TOKEN), setiap permintaan wajib membawa `Authorization: Bearer <token>`."""
    expected = f"Bearer {token}".encode("utf-8") if token else None

    class Handler(BaseHTTPRequestHandler):
        def _authorized(self):
            if expected is None:
                return True
            given = self.headers.get("Authorization", "").encode("utf-8")
            if hmac.compare_digest(given, expected):
                return True
            self._send(401, {"error": "unauthorized"})
            return False

        def _send(self, code, body):
            payload = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self):
            if not self._authorized():
                return
            if self.path == "/health":
                self._send(200, {**detector.health(), "tts": speaker is not None})
            else:
                self._send(404, {"error": "not found"})

        def _tts(self):
            if speaker is None:
                return self._send(503, {"error": "tts model not installed"})
            try:
                length = int(self.headers.get("Content-Length", "0"))
                text = json.loads(self.rfile.read(length).decode("utf-8"))["text"]
                if not isinstance(text, str) or not text.strip():
                    raise ValueError("text must be a non-empty string")
                audio = speaker.wav(text)
            except (KeyError, ValueError, json.JSONDecodeError) as error:
                return self._send(400, {"error": str(error)})
            self.send_response(200)
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Content-Length", str(len(audio)))
            self.end_headers()
            self.wfile.write(audio)

        def do_POST(self):
            if not self._authorized():
                return
            if self.path == "/tts":
                return self._tts()
            if self.path != "/predict":
                return self._send(404, {"error": "not found"})
            try:
                length = int(self.headers.get("Content-Length", "0"))
                body = json.loads(self.rfile.read(length).decode("utf-8"))
                texts = body["texts"]
                if not isinstance(texts, list) or not all(isinstance(t, str) for t in texts):
                    raise ValueError("texts must be a list of strings")
                if not 1 <= len(texts) <= MAX_TEXTS:
                    raise ValueError(f"send 1 to {MAX_TEXTS} texts per request")
            except (KeyError, ValueError, json.JSONDecodeError) as error:
                return self._send(400, {"error": str(error)})
            self._send(200, {"results": detector.predict(texts)})

        def log_message(self, fmt, *args):  # sunyi: isi pesan tidak boleh muncul di konsol
            pass

    return Handler


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default=os.environ.get("JUDOL_MODEL_DIR", str(HERE / "model")))
    parser.add_argument("--port", type=int, default=int(os.environ.get("JUDOL_PORT", "8765")))
    parser.add_argument("--tts-model", default=os.environ.get("JUDOL_TTS_DIR", str(HERE / "tts-model")))
    args = parser.parse_args()
    detector = Detector(Path(args.model))
    print(f"model: {detector.dir} | device: {detector.device} | thresholds: {detector.thresholds}", flush=True)
    tts_dir = Path(args.tts_model)
    speaker = Speaker(tts_dir) if (tts_dir / "config.json").exists() else None
    print(f"tts: {'aktif (' + str(tts_dir) + ')' if speaker else 'nonaktif (folder tts-model tidak ada)'}", flush=True)
    # Thread terpisah per permintaan: sintesis suara tidak menahan prediksi judol (masing-masing punya kunci sendiri).
    # Bawaan hanya 127.0.0.1. Di Hugging Face Space (JUDOL_HOST=0.0.0.0) Space dibuat private, jadi setiap
    # permintaan harus membawa token Hugging Face; Space-nya sendiri yang menolak permintaan tanpa token.
    host = os.environ.get("JUDOL_HOST", "127.0.0.1")
    token = os.environ.get("JUDOL_TOKEN", "").strip() or None
    print(f"token: {'wajib' if token else 'tidak dipakai (hanya untuk akses lokal)'}", flush=True)
    server = ThreadingHTTPServer((host, args.port), make_handler(detector, speaker, token))
    print(f"judol service ready on http://{host}:{args.port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
