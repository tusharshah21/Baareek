import tseslint from 'typescript-eslint';

const network = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'navigator'];
const sarvamUrl = 'Only packages/sarvam may talk to Sarvam.';

export default tseslint.config(
  { ignores: ['private/', '**/node_modules/', '**/coverage/', '**/reports/', '**/.stryker-tmp/', '**/compile-fail/', '**/.next/', '**/next-env.d.ts', '**/test-results/'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: { '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }] },
  },
  {
    files: ['**/*.{ts,tsx,js,mjs,cjs}'],
    ignores: ['packages/sarvam/**', 'eslint.config.mjs'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'Literal[value=/api\\.sarvam\\.ai/]', message: sarvamUrl },
        { selector: 'TemplateElement[value.raw=/api\\.sarvam\\.ai/]', message: sarvamUrl },
      ],
    },
  },
  {
    files: ['packages/label-core/src/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', 'globalThis', 'self', 'window', ...network],
    },
  },
);
