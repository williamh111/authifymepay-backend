// -----------------------------------------------------------------------------
// eslint.config.js — Configuration ESLint.
//
// Format "flat config" (standard depuis ESLint 9). Le fichier est chargé
// automatiquement par la commande `eslint` à la racine du projet.
//
// Stratégie retenue :
//   - règles recommandées par l'équipe ESLint (base solide, peu intrusive) ;
//   - quelques règles supplémentaires utiles côté Node.js ;
//   - intégration avec Prettier (via eslint-config-prettier) pour éviter
//     que les deux outils se marchent dessus sur le formatage.
// -----------------------------------------------------------------------------

'use strict';

const js = require('@eslint/js');
const globals = require('globals');
const prettier = require('eslint-config-prettier');

module.exports = [
  // Périmètre : fichiers à analyser et dossiers à ignorer.
  {
    ignores: ['node_modules/**', 'references/**', 'coverage/**', 'dist/**', 'build/**'],
  },

  // Règles recommandées officielles ESLint.
  js.configs.recommended,

  // Configuration spécifique au projet (environnement Node, règles perso).
  {
    files: ['src/**/*.js', '*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: {
        ...globals.node,
      },
    },
    rules: {
      // Autorise les arguments / variables préfixés par "_" (convention
      // pour signaler qu'ils sont intentionnellement inutilisés, typique
      // des middlewares d'erreur Express : (err, req, res, _next)).
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      // console.log est acceptable sur un serveur (logs applicatifs).
      'no-console': 'off',
      // Interdit var, impose const/let.
      'no-var': 'error',
      // Préfère const quand la variable n'est pas réassignée.
      'prefer-const': 'warn',
      // Utilise toujours === / !==.
      eqeqeq: ['error', 'always'],
    },
  },

  // DOIT rester en dernier : désactive les règles ESLint qui entrent
  // en conflit avec le formatage de Prettier.
  prettier,
];
