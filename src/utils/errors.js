// -----------------------------------------------------------------------------
// src/utils/errors.js
// Classes d'erreurs typées utilisées partout dans l'API.
//
// Principe : n'importe quelle couche (controller, service, middleware) peut
// `throw new AuthError(...)` sans se soucier du code HTTP à renvoyer.
// Le gestionnaire d'erreur central (src/server.js) lit `err.status`, `err.code`
// et éventuellement `err.details` pour formater la réponse JSON.
// -----------------------------------------------------------------------------

'use strict';

// Erreur applicative de base. Toutes nos erreurs custom en dérivent.
class AppError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.code = code;
    // Capture un stack trace propre (retire le constructeur du trace).
    if (Error.captureStackTrace) Error.captureStackTrace(this, this.constructor);
  }
}

// 400 — données d'entrée invalides (échec de validation Zod notamment).
class ValidationError extends AppError {
  constructor(message = 'Données invalides.', details = null) {
    super(message, 400, 'VALIDATION_ERROR');
    this.details = details;
  }
}

// 401 — authentification absente, invalide ou expirée.
class AuthError extends AppError {
  constructor(message = 'Identifiants invalides.') {
    super(message, 401, 'AUTH_ERROR');
  }
}

// 403 — utilisateur authentifié mais pas autorisé pour cette action.
class ForbiddenError extends AppError {
  constructor(message = 'Accès refusé.') {
    super(message, 403, 'FORBIDDEN');
  }
}

// 404 — ressource inexistante.
class NotFoundError extends AppError {
  constructor(message = 'Ressource introuvable.') {
    super(message, 404, 'NOT_FOUND');
  }
}

// 409 — conflit avec l'état actuel (ex : email déjà inscrit).
class ConflictError extends AppError {
  constructor(message = 'Conflit avec une ressource existante.') {
    super(message, 409, 'CONFLICT');
  }
}

module.exports = {
  AppError,
  ValidationError,
  AuthError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
};
