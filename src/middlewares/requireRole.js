// -----------------------------------------------------------------------------
// src/middlewares/requireRole.js
// Middleware "usine" : renvoie un middleware Express qui vérifie que
// req.user.role est dans la liste autorisée.
//
// Usage :
//   router.get('/admin', authenticate, requireRole('ADMIN'), handler)
//   router.post('/jobs', authenticate, requireRole('ADMIN', 'COMPANY'), handler)
//
// IMPORTANT : doit être placé APRÈS `authenticate` (il lit req.user).
// -----------------------------------------------------------------------------

'use strict';

const { AuthError, ForbiddenError } = require('../utils/errors');

function requireRole(...allowedRoles) {
  if (allowedRoles.length === 0) {
    throw new Error('requireRole() doit être appelé avec au moins un rôle.');
  }

  return function requireRoleMiddleware(req, res, next) {
    if (!req.user) {
      // Garde-fou : signal clair d'un oubli de `authenticate` en amont.
      return next(new AuthError('Authentification requise.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError('Accès refusé.'));
    }
    return next();
  };
}

module.exports = requireRole;
