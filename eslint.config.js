import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/**', 'dist-card/**', 'legacy/**', 'node_modules/**', 'docs/**', 'test-results/**', '.claude/**', '.lab/**'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.browser } },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
      'no-useless-assignment': 'off', // defaults that every branch overrides are kept as documentation
      'no-empty': ['error', { allowEmptyCatch: true }]
    }
  },
  {
    files: ['*.js', 'tests/**/*.{js,mjs}', 'tools/**/*.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-empty': ['error', { allowEmptyCatch: true }] }
  }
];
