// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * Flat ESLint configuration.
 *
 * `.astro` components are intentionally excluded here: they are type-checked and
 * validated by `astro check` (which understands the template language), while
 * this config covers the TypeScript sources, Node build scripts and tests.
 */
export default tseslint.config(
  {
    ignores: [
      'dist/**',
      '.astro/**',
      'node_modules/**',
      'tests/fixtures/generated/**',
      'artifacts/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,mjs,js}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: {
        console: 'readonly',
        process: 'readonly',
        Buffer: 'readonly',
        URL: 'readonly',
        URLSearchParams: 'readonly',
        document: 'readonly',
        window: 'readonly',
        navigator: 'readonly',
        sessionStorage: 'readonly',
        fetch: 'readonly',
        crypto: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        HTMLElement: 'readonly',
      },
    },
    rules: {
      'no-console': 'off',
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
      'no-var': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
    },
  },
  {
    files: ['scripts/**/*.mjs', 'tests/**/*.ts'],
    languageOptions: {
      globals: {
        // Referenced inside page.evaluate() bodies, which execute in the browser.
        getComputedStyle: 'readonly',
        document: 'readonly',
        window: 'readonly',
        Element: 'readonly',
      },
    },
    rules: {
      // Scripts and tests are allowed to be pragmatic about explicit types.
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    // The analytics client is a hand-written, dependency-free browser script
    // deliberately written in conservative ES5 so it runs unchanged in old
    // browsers. It is not TypeScript and must not be linted as if it were.
    files: ['public/**/*.js'],
    languageOptions: {
      ecmaVersion: 5,
      sourceType: 'script',
      globals: {
        window: 'readonly',
        document: 'readonly',
        navigator: 'readonly',
        sessionStorage: 'readonly',
        fetch: 'readonly',
        crypto: 'readonly',
        URLSearchParams: 'readonly',
        Uint8Array: 'readonly',
        JSON: 'readonly',
        Date: 'readonly',
        Math: 'readonly',
        String: 'readonly',
      },
    },
    rules: {
      'no-var': 'off',
      'prefer-const': 'off',
      'no-empty': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      eqeqeq: ['error', 'always'],
    },
  },
);
