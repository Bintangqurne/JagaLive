/** Akun demo hasil seed. Satu sumber untuk seed database, halaman login, dan tes. */
export const DEMO_ACCOUNTS = {
  admin: { id: "usr_admin", email: "admin@example.com" },
  creator: { id: "usr_raka", email: "raka@example.com" },
  newCreator: { id: "usr_sari", email: "sari@example.com" },
} as const;

export type DemoAccountKey = keyof typeof DEMO_ACCOUNTS;
export const DEMO_ACCOUNT_KEYS = ["creator", "newCreator", "admin"] as const satisfies readonly DemoAccountKey[];
