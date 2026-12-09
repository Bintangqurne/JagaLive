import { DEMO_ACCOUNTS } from "@jagalive/shared";
import { describe, expect, it } from "vitest";

import { demoAdminEnabled, HIDDEN_EMAIL, HIDDEN_NAME, isDemoAdmin, maskIdentities, visibleIdentity } from "./demo";

const real = { name: "Nama Asli", email: "asli@contoh.test", googleId: "g-1" };
const seeded = { name: "Raka Pratama", email: "raka@example.com", googleId: null };

describe("akun demo", () => {
  it("login admin demo bisa ditutup terpisah dari mode demo", () => {
    expect(demoAdminEnabled({ DEMO_MODE: "true" })).toBe(true);
    expect(demoAdminEnabled({ DEMO_MODE: "true", DEMO_ADMIN: "false" })).toBe(false);
    expect(demoAdminEnabled({ DEMO_MODE: "false" })).toBe(false);
  });

  it("admin demo tidak melihat identitas akun asli, admin sungguhan melihatnya", () => {
    expect(isDemoAdmin(DEMO_ACCOUNTS.admin.id)).toBe(true);
    expect(visibleIdentity(real, DEMO_ACCOUNTS.admin.id)).toEqual({ name: HIDDEN_NAME, email: HIDDEN_EMAIL });
    expect(visibleIdentity(seeded, DEMO_ACCOUNTS.admin.id)).toEqual({ name: seeded.name, email: seeded.email });
    expect(visibleIdentity(real, "usr_admin_asli")).toEqual({ name: real.name, email: real.email });
  });

  it("menyamarkan identitas di teks dan metadata bertingkat", () => {
    const masked = maskIdentities({ email: real.email, list: [`ke ${real.email}`], amount: 5 }, [real.email]);
    expect(masked).toEqual({ email: HIDDEN_EMAIL, list: [`ke ${HIDDEN_EMAIL}`], amount: 5 });
  });
});
