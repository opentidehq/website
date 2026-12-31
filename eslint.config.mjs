import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';

const eslintConfig = defineConfig([
  ...nextVitals,
  globalIgnores(['.source/**', 'out/**', 'content/docs/**', 'public/engine/**', 'public/decks/**', 'public/proofs-data/**', 'vendor/**']),
]);

export default eslintConfig;
