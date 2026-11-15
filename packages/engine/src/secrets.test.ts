import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";

import { decryptSecret, encryptSecret, SecretKeyError } from "./secrets";

const KEY = randomBytes(32).toString("base64url");

describe("encryptSecret / decryptSecret", () => {
  it("bolak-balik utuh, dan hasil enkripsi selalu berbeda (IV acak) serta tidak memuat teks asli", () => {
    const a = encryptSecret("1//refresh-token-rahasia", KEY);
    const b = encryptSecret("1//refresh-token-rahasia", KEY);
    expect(a).not.toBe(b);
    expect(a).not.toContain("refresh-token-rahasia");
    expect(decryptSecret(a, KEY)).toBe("1//refresh-token-rahasia");
  });

  it("menolak kunci lain dan isi yang diubah", () => {
    const token = encryptSecret("rahasia", KEY);
    expect(() => decryptSecret(token, randomBytes(32).toString("base64url"))).toThrow();
    const [v, iv, tag, ct] = token.split(".");
    const tampered = [v, iv, tag, Buffer.from("lain").toString("base64url") + ct!.slice(6)].join(".");
    expect(() => decryptSecret(tampered, KEY)).toThrow();
  });

  it("memberi pesan jelas bila kunci kosong atau panjangnya salah", () => {
    expect(() => encryptSecret("x", "")).toThrow(SecretKeyError);
    expect(() => encryptSecret("x", "pendek")).toThrow(/32 byte/);
  });
});
