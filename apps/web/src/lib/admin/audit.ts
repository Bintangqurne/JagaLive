import "server-only";

import { prisma, type Prisma } from "@jagalive/db";

/**
 * Catat aksi admin. Dipanggil pada SETIAP perubahan data oleh admin.
 * `action` memakai format "objek.aksi" (mis. "user.suspend", "plan.update").
 */
export async function logAudit(
  adminId: string,
  action: string,
  target: string,
  metadata?: Prisma.InputJsonValue,
): Promise<void> {
  await prisma.adminAuditLog.create({ data: { adminId, action, target, metadata } });
}

/** Label bahasa Indonesia untuk tampilan log audit. */
export const AUDIT_LABEL: Record<string, string> = {
  "user.suspend": "Suspend pengguna",
  "user.activate": "Aktifkan pengguna",
  "user.change-plan": "Ubah paket pengguna",
  "plan.create": "Buat paket",
  "plan.update": "Ubah paket",
  "plan.delete": "Hapus paket",
  "transaction.refund": "Refund transaksi",
  "rule.create": "Tambah aturan",
  "rule.update": "Ubah aturan",
  "rule.enable": "Aktifkan aturan",
  "rule.disable": "Nonaktifkan aturan",
  "rule.delete": "Hapus aturan",
  "fp.approve": "Setujui laporan salah deteksi",
  "fp.reject": "Tolak laporan salah deteksi",
  "payout.approve": "Cairkan penarikan",
  "payout.reject": "Tolak penarikan",
};
