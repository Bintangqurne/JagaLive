import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // Modul "server-only" sengaja melempar di luar React Server; di unit test cukup modul kosong.
      "server-only": path.resolve(import.meta.dirname, "src/test/server-only.ts"),
    },
  },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
