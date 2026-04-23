// -----------------------------------------------------------------------------
// src/middlewares/authenticate.js
// Vérifie le JWT d'access token et attache req.user si valide.
//
// À utiliser sur toute route protégée :
//   router.get('/protected', authenticate, handler)
//
// En cas d'échec, renvoie 401 via le gestionnaire d'erreur central
// (AuthError → status 401, code AUTH_ERROR).
// -----------------------------------------------------------------------------

'use strict';

const authService = require('../services/auth.service');
const { AuthError } = require('../utils/errors');

function authenticate(req, res, next) {
  const header = req.headers.authorization;

  // Format attendu : "Authorization: Bearer <token>"
  if (!header || !header.startsWith('Bearer ')) {
    return next(new AuthError('Token manquant.'));
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) return next(new AuthError('Token manquant.'));

  try {
    const payload = authService.verifyAccessToken(token);
    // On expose un objet propre (nom friendly `id` plutôt que `sub`).
    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AuthError('Token expiré.'));
    }
    return next(new AuthError('Token invalide.'));
  }
}

module.exports = authenticate;
