import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";

import { decryptSession, encryptSession } from "./session-core";

const SECRET = "x".repeat(40);
const OTHER = "y".repeat(40);

describe("sesi stateless", () => {
  it("round-trip: payload kembali utuh", async () => {
    const token = await encryptSession({ userId: "usr_1", role: "ADMIN" }, SECRET);
    expect(await decryptSession(token, SECRET)).toEqual({ userId: "usr_1", role: "ADMIN" });
  });

  it("menolak token tanpa nilai atau sampah", async () => {
    expect(await decryptSession(undefined, SECRET)).toBeNull();
    expect(await decryptSession("", SECRET)).toBeNull();
    expect(await decryptSession("bukan.token.jwt", SECRET)).toBeNull();
  });

  it("menolak token yang ditandatangani kunci lain", async () => {
    const token = await encryptSession({ userId: "usr_1", role: "CREATOR" }, OTHER);
    expect(await decryptSession(token, SECRET)).toBeNull();
  });

  it("menolak token yang payload-nya diubah", async () => {
    const token = await encryptSession({ userId: "usr_1", role: "CREATOR" }, SECRET);
    const [header, , signature] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ role: "ADMIN", sub: "usr_1", exp: 9_999_999_999 })).toString("base64url");
    expect(await decryptSession(`${header}.${forged}.${signature}`, SECRET)).toBeNull();
  });

  it("menolak token kedaluwarsa", async () => {
    const expired = await new SignJWT({ role: "CREATOR" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("usr_1")
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(SECRET));
    expect(await decryptSession(expired, SECRET)).toBeNull();
  });

  it("menolak peran di luar CREATOR/ADMIN dan algoritma 'none'", async () => {
    const weirdRole = await new SignJWT({ role: "SUPERUSER" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("usr_1")
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));
    expect(await decryptSession(weirdRole, SECRET)).toBeNull();

    const none = [
      Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url"),
      Buffer.from(JSON.stringify({ role: "ADMIN", sub: "usr_1", exp: 9_999_999_999 })).toString("base64url"),
      "",
    ].join(".");
    expect(await decryptSession(none, SECRET)).toBeNull();
  });
});
