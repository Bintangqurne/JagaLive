import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Enkripsi rahasia yang disimpan di database (refresh token YouTube) dengan AES-256-GCM. Kunci 32 byte dari
 * TOKEN_ENCRYPTION_KEY (base64url), dibuat dengan:
 *   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
 * Format: v1.<iv>.<tag>.<ciphertext> (base64url). Hanya untuk sisi server (web dan worker).
 */

export class SecretKeyError extends Error {}

function keyFrom(raw = process.env.TOKEN_ENCRYPTION_KEY): Buffer {
  if (!raw) throw new SecretKeyError("TOKEN_ENCRYPTION_KEY belum diatur di .env (32 byte acak, base64url).");
  const key = Buffer.from(raw, "base64url");
  if (key.length !== 32) throw new SecretKeyError("TOKEN_ENCRYPTION_KEY harus 32 byte (base64url, 43 karakter).");
  return key;
}

export function encryptSecret(plain: string, rawKey?: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(rawKey), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}

/** Melempar bila kunci salah atau isinya diubah (tag autentikasi GCM tidak cocok). */
export function decryptSecret(token: string, rawKey?: string): string {
  const [version, iv, tag, ciphertext] = token.split(".");
  if (version !== "v1" || !iv || !tag || ciphertext === undefined) throw new Error("Format rahasia terenkripsi tidak dikenal.");
  const decipher = createDecipheriv("aes-256-gcm", keyFrom(rawKey), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
}
