/** Pemuat popup Midtrans Snap di browser (dipakai billing paket dan halaman donasi). Tanpa kunci rahasia. */

export interface SnapHandlers {
  onSuccess?: (result: unknown) => void;
  onPending?: (result: unknown) => void;
  onError?: (result: unknown) => void;
  onClose?: () => void;
}

interface SnapApi {
  pay(token: string, handlers: SnapHandlers): void;
}

declare global {
  interface Window {
    snap?: SnapApi;
  }
}

export interface SnapPayload {
  token: string;
  clientKey: string;
  snapJsUrl: string;
}

let loading: Promise<SnapApi> | null = null;

function loadSnap(payload: SnapPayload): Promise<SnapApi> {
  if (window.snap) return Promise.resolve(window.snap);
  loading ??= new Promise<SnapApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = payload.snapJsUrl;
    script.dataset.clientKey = payload.clientKey;
    script.async = true;
    script.onload = () => (window.snap ? resolve(window.snap) : reject(new Error("snap.js termuat tetapi tidak tersedia.")));
    script.onerror = () => reject(new Error("Gagal memuat Midtrans Snap. Periksa koneksi internet."));
    document.body.appendChild(script);
  }).catch((error: Error) => {
    loading = null;
    removeSnapScripts();
    throw error;
  });
  return loading;
}

function removeSnapScripts() {
  document.querySelectorAll("script[data-client-key]").forEach((node) => node.remove());
}

/** Buka popup pembayaran. Mengembalikan promise yang selesai saat popup memanggil salah satu handler. */
export async function openSnap(payload: SnapPayload): Promise<"success" | "pending" | "error" | "closed"> {
  const snap = await loadSnap(payload);
  return new Promise((resolve) => {
    snap.pay(payload.token, {
      onSuccess: () => resolve("success"),
      onPending: () => resolve("pending"),
      onError: () => resolve("error"),
      onClose: () => resolve("closed"),
    });
  });
}
