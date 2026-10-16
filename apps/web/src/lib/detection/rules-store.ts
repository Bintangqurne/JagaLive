import "server-only";

// Aturan global dibagi dengan worker; implementasinya ada di @jagalive/engine.
export { getActiveRules, invalidateRulesCache } from "@jagalive/engine";
