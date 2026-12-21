// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import globals from 'globals';

/**
 * The planning engine (src/engine) must stay pure: no UI, storage, i18n or
 * browser APIs, and no hidden sources of nondeterminism. See design.md, decision 2.
 */
const ENGINE_FORBIDDEN_PACKAGES = [
  'react',
  'react-dom',
  'react-router',
  'react-i18next',
  'i18next',
  'dexie',
  'dexie-react-hooks',
  'zustand',
  'motion',
  'radix-ui',
  'lucide-react',
];

const ENGINE_FORBIDDEN_GLOBALS = [
  'window',
  'document',
  'navigator',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'fetch',
  'XMLHttpRequest',
  'crypto',
].map((name) => ({ name, message: 'The planning engine must not use browser APIs. Pass data in instead.' }));

export default tseslint.config(
  {
    ignores: ['dist', 'dev-dist', 'coverage', 'playwright-report', 'test-results', 'node_modules'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      'jsx-a11y': jsxA11y,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.strict.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'Rendering raw HTML is not allowed. Render text instead (design.md, decision 10).',
        },
      ],
    },
  },
  {
    // Node-side files: configs, scripts and end-to-end tests.
    files: ['*.config.{ts,js}', 'scripts/**/*.ts', 'tests/e2e/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['src/engine/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ENGINE_FORBIDDEN_PACKAGES.map((name) => ({
            name,
            message: 'The planning engine must stay pure (design.md, decision 2).',
          })),
          patterns: [
            {
              group: ['@/app/*', '@/features/*', '@/ui/*', '@/data/*', '@/lib/*', '../*'],
              message: 'The planning engine may only import from inside src/engine.',
            },
          ],
        },
      ],
      'no-restricted-globals': ['error', ...ENGINE_FORBIDDEN_GLOBALS],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'Pass the current time in as an argument.' },
        {
          object: 'Math',
          property: 'random',
          message: 'Use a seeded random generator passed in as an argument.',
        },
      ],
    },
  },
);
