// -----------------------------------------------------------------------------
// src/validation/auth.schemas.js
// Schémas Zod pour les endpoints d'authentification.
//
// Sont consommés par le middleware `validate(schema)` qui :
//   - parse req.body avec le schéma ;
//   - rejette avec une ValidationError 400 si échec ;
//   - remplace req.body par la version "parsée" (trim, toLowerCase, etc.).
//
// Tous les messages sont en français.
// -----------------------------------------------------------------------------

'use strict';

const { z } = require('zod');
const { Role } = require('../constants/enums');

// Valeurs acceptées pour le champ `role`.
const ROLE_VALUES = Object.values(Role);

// Email : trim + lower-case puis validation RFC 5322 (approximée par Zod).
const emailSchema = z.string().trim().toLowerCase().email('Email invalide.');

// Mot de passe : 10-100 caractères, complexité forte.
// Chaque règle a son propre message pour remonter précisément ce qui manque.
const passwordSchema = z
  .string()
  .min(10, 'Le mot de passe doit contenir au moins 10 caractères.')
  .max(100, 'Le mot de passe ne peut dépasser 100 caractères.')
  .regex(/[A-Z]/, 'Au moins une majuscule est requise.')
  .regex(/[a-z]/, 'Au moins une minuscule est requise.')
  .regex(/[0-9]/, 'Au moins un chiffre est requis.')
  .regex(/[^A-Za-z0-9]/, 'Au moins un caractère spécial est requis.');

// Rôle : on utilise `.refine()` plutôt que `z.enum()` pour avoir un message
// d'erreur entièrement maîtrisé en français, peu importe la version de Zod.
const roleSchema = z.string().refine((v) => ROLE_VALUES.includes(v), {
  message: `Rôle invalide. Valeurs acceptées : ${ROLE_VALUES.join(', ')}.`,
});

// Schéma pour POST /api/auth/register
const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  role: roleSchema,
});

// Schéma pour POST /api/auth/login
// On n'applique PAS la complexité au login (le mot de passe stocké peut
// suivre une ancienne policy, ou le candidat peut juste tester une mauvaise
// valeur). On vérifie uniquement la présence.
const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Mot de passe requis.'),
});

module.exports = {
  registerSchema,
  loginSchema,
};
