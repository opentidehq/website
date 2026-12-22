import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';

const eslintConfig = defineConfig([
  ...nextVitals,
  globalIgnores(['.source/**', 'out/**', 'content/docs/**', 'public/playground/engine/**', 'public/blog-builds/**', 'vendor/**']),
]);

export default eslintConfig;
