// -----------------------------------------------------------------------------
// src/middlewares/rateLimit.js
// Configurations de rate limiting par zone de l'API.
//
// Couches "defense in depth" :
//   - generalApiLimiter : plafond global sur TOUT /api (anti-abus général).
//   - loginLimiter      : strict sur /api/auth/login (anti-brute-force).
//   - registerLimiter   : strict sur /api/auth/register (anti-spam comptes).
//
// Les trois s'additionnent : une requête /api/auth/login sera comptée
// dans le general + le login limiter. C'est voulu (defense in depth,
// coût CPU/mémoire négligeable).
//
// En-têtes RateLimit-* au format draft-7 (IETF) pour que le client
// connaisse son quota restant.
// -----------------------------------------------------------------------------

'use strict';

const rateLimit = require('express-rate-limit');

// Format uniforme des messages d'erreur 429.
function errorBody(message) {
  return {
    error: 'TooManyRequests',
    code: 'RATE_LIMITED',
    message,
  };
}

// 5 inscriptions par heure et par IP — anti-spam de comptes.
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: errorBody("Trop de tentatives d'inscription. Réessayez dans une heure."),
});

// 10 connexions par 15 minutes et par IP — anti-brute-force.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: errorBody('Trop de tentatives de connexion. Réessayez dans 15 minutes.'),
});

// 100 requêtes par 15 minutes et par IP — garde-fou global sur toute l'API.
const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: errorBody('Trop de requêtes. Réessayez dans quelques instants.'),
});

// 5 messages de contact par heure et par IP — anti-spam formulaire.
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: errorBody('Trop de messages de contact. Réessayez dans une heure.'),
});

// 60 requêtes / 15 min / IP sur les endpoints publics de créneaux et de
// consultation booking — le widget front peut recharger plusieurs fois
// pendant la navigation, c'est normal.
const appointmentsPublicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: errorBody('Trop de consultations de créneaux. Réessayez dans quelques minutes.'),
});

// 10 écritures publiques / h / IP — s'applique aux endpoints publics qui
// créent des ressources sans authentification (candidature spontanée, apply
// à une offre, booking RDV invité). Anti-spam de profils et de candidatures.
const publicWriteLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: errorBody('Trop de soumissions. Réessayez dans une heure.'),
});

module.exports = {
  registerLimiter,
  loginLimiter,
  generalApiLimiter,
  contactLimiter,
  appointmentsPublicLimiter,
  publicWriteLimiter,
};
