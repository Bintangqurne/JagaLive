import { describe, expect, it } from "vitest";

import { alertAppearanceSchema } from "./schemas";
import { DEFAULT_ALERT_STYLE, hiddenTransform, pickImageSlot, toAlertStyle } from "./alert-style";
import { checkImageFile, detectImageType, MAX_IMAGE_BYTES } from "./image-file";

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));

describe("detectImageType", () => {
  it("mengenali PNG, JPG, GIF, dan WEBP dari isi berkas", () => {
    expect(detectImageType(bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(detectImageType(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectImageType(bytes("GIF89a", [0, 0]))).toBe("image/gif");
    expect(detectImageType(bytes("RIFF", [0, 0, 0, 0], "WEBP"))).toBe("image/webp");
  });

  it("menolak berkas lain walau namanya .png (mis. HTML atau SVG berisi skrip)", () => {
    expect(detectImageType(bytes("<html>bukan gambar</html>"))).toBeNull();
    expect(detectImageType(bytes("<svg onload=alert(1)>"))).toBeNull();
    expect(checkImageFile(new Uint8Array(0))).toEqual({ ok: false, error: "Berkas kosong." });
    expect(checkImageFile(new Uint8Array(MAX_IMAGE_BYTES + 1)).ok).toBe(false);
  });
});

describe("pickImageSlot", () => {
  it("gambar spesial hanya untuk donasi mencapai batas, selain itu gambar biasa", () => {
    expect(pickImageSlot(100_000, 50_000, ["default", "special"])).toBe("special");
    expect(pickImageSlot(10_000, 50_000, ["default", "special"])).toBe("default");
    expect(pickImageSlot(100_000, null, ["default", "special"])).toBe("default");
    expect(pickImageSlot(100_000, 50_000, ["default"])).toBe("default");
    expect(pickImageSlot(10_000, 50_000, ["special"])).toBeNull();
    expect(pickImageSlot(10_000, null, [])).toBeNull();
  });
});

describe("gaya alert", () => {
  it("nilai tersimpan yang aneh kembali ke bawaan", () => {
    expect(toAlertStyle({ alertPosition: "kiri", alertColor: "red", alertAnimation: "putar", alertScale: 999 })).toEqual({ ...DEFAULT_ALERT_STYLE, scale: 150 });
    expect(toAlertStyle({ alertPosition: "top", alertColor: "#FD6118", alertAnimation: "pop", alertScale: 80 })).toEqual({ position: "top", color: "#FD6118", animation: "pop", scale: 80 });
  });

  it("animasi geser masuk dari arah tepi tempat alert berada", () => {
    expect(hiddenTransform("slide", "top")).toContain("-");
    expect(hiddenTransform("slide", "bottom")).not.toContain("-");
  });

  it("schema menolak warna bukan hex dan ukuran di luar batas", () => {
    const ok = { alertPosition: "center", alertColor: "#16A34A", alertAnimation: "fade", alertScale: 120, specialImageMinAmount: 50_000 };
    expect(alertAppearanceSchema.safeParse(ok).success).toBe(true);
    expect(alertAppearanceSchema.safeParse({ ...ok, alertColor: "url(javascript:1)" }).success).toBe(false);
    expect(alertAppearanceSchema.safeParse({ ...ok, alertScale: 300 }).success).toBe(false);
    expect(alertAppearanceSchema.safeParse({ ...ok, specialImageMinAmount: null }).success).toBe(true);
  });
});
