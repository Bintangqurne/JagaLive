import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

// Konfigurasi lint bersama untuk packages/* (TypeScript murni).
export default defineConfig([
  globalIgnores(["**/generated/**", "**/node_modules/**"]),
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
]);
