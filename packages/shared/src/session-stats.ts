import { REMOVING_ACTIONS, type ModerationAction } from "./constants";

export interface SessionStats {
  /** Pesan yang benar-benar dihapus (aksi DELETE, TIMEOUT, atau BAN) dan tidak dibatalkan. */
  spamDeleted: number;
  usersTimedOut: number;
  usersBanned: number;
}

/**
 * Statistik sesi dari log moderasi. Tindakan yang di-undo tidak dihitung; aksi FLAG
 * (mode simulasi) tidak menghapus apa pun sehingga juga tidak dihitung.
 */
export function computeSessionStats(logs: readonly { action: ModerationAction; undone: boolean }[]): SessionStats {
  const active = logs.filter((log) => !log.undone);
  return {
    spamDeleted: active.filter((log) => REMOVING_ACTIONS.includes(log.action)).length,
    usersTimedOut: active.filter((log) => log.action === "TIMEOUT").length,
    usersBanned: active.filter((log) => log.action === "BAN").length,
  };
}
