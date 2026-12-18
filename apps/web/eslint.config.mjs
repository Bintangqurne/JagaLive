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
    // Komponen dasar shadcn/ui (dipasang lewat CLI shadcn); tidak diedit manual.
    "src/components/ui/**",
    // Pemilih preset tema.
    "src/components/theme-preset-selector.tsx",
    "src/lib/theme-preset*.ts",
    // Komponen dasar dan animasi (Magic UI) halaman marketing, juga tidak diedit manual.
    "src/components/marketing/ui/**",
    "src/components/marketing/magicui/**",
  ]),
]);

export default eslintConfig;
