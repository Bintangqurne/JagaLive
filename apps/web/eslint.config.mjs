import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Primitive shadcn/ui hasil salinan template; tidak diedit manual.
    "src/components/ui/**",
    // Pemilih preset tema bawaan template admin (kode asli, tidak diedit).
    "src/components/theme-preset-selector.tsx",
    "src/lib/theme-preset*.ts",
    // Primitive dan komponen animasi template Plasma, juga tidak diedit manual.
    "src/components/marketing/ui/**",
    "src/components/marketing/magicui/**",
  ]),
]);

export default eslintConfig;
