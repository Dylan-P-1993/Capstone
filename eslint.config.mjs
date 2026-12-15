import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';

// Lint rules for the whole project. Run with: npm run lint
export default [
  { ignores: ['**/node_modules/', 'client/dist/'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    rules: {
      // Leaving out a value you don't need, like ({ total, ...rest }), is fine.
      'no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },
  // The server, the shared Pathfinder code and the tests run in Node.
  {
    files: ['server/**/*.js', 'shared/**/*.js', 'eslint.config.mjs'],
    languageOptions: { globals: globals.node },
  },
  // The React app runs in the browser.
  {
    files: ['client/src/**/*.{js,jsx}'],
    ...react.configs.flat.recommended,
    ...react.configs.flat['jsx-runtime'],
    languageOptions: {
      ...react.configs.flat.recommended.languageOptions,
      globals: globals.browser,
    },
    plugins: { react, 'react-hooks': reactHooks },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // This project doesn't use PropTypes.
      'react/prop-types': 'off',
    },
  },
  // The service worker and the Vite config.
  { files: ['client/public/sw.js'], languageOptions: { globals: globals.serviceworker } },
  { files: ['client/vite.config.js'], languageOptions: { globals: globals.node } },
];
