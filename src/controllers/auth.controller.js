// -----------------------------------------------------------------------------
// src/controllers/auth.controller.js
// Controllers HTTP de l'authentification.
//
// Rôle : interface mince entre Express et le service métier.
//   - lit req.body / req.cookies ;
//   - délègue TOUT le travail à auth.service ;
//   - pose le cookie refresh, formate le status + le JSON de sortie.
//
// Aucune logique crypto ou DB ici : tout est dans auth.service.
// -----------------------------------------------------------------------------

'use strict';

const authService = require('../services/auth.service');
const { AuthError } = require('../utils/errors');

// --- Configuration du cookie refresh ---------------------------------------
// HttpOnly : inaccessible depuis document.cookie → protection XSS.
// Secure   : activé en prod (HTTPS). Désactivé en dev (HTTP localhost) sinon
//            le navigateur refuse d'envoyer le cookie.
// SameSite=strict : bloque totalement l'envoi cross-site → protection CSRF.
// path=/api/auth  : le cookie n'est envoyé qu'aux endpoints d'auth → surface
//                   d'attaque CSRF réduite au strict minimum.
const REFRESH_COOKIE_NAME = 'refreshToken';

function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 jours, aligné avec JWT_REFRESH_EXPIRES_IN
  };
}

// --- Handlers --------------------------------------------------------------

// POST /api/auth/register
async function register(req, res) {
  const { user, tokens } = await authService.registerUser(req.body);
  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, refreshCookieOptions());
  res.status(201).json({
    user,
    accessToken: tokens.accessToken,
  });
}

// POST /api/auth/login
async function login(req, res) {
  const { user, tokens } = await authService.loginUser(req.body);
  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, refreshCookieOptions());
  res.status(200).json({
    user,
    accessToken: tokens.accessToken,
  });
}

// POST /api/auth/refresh
async function refresh(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!token) throw new AuthError('Refresh token manquant.');

  const { user, tokens } = await authService.refreshTokens(token);
  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, refreshCookieOptions());
  res.status(200).json({
    user,
    accessToken: tokens.accessToken,
  });
}

// POST /api/auth/logout
// En stateless JWT, tout ce que le serveur peut faire est retirer le cookie.
// Le access token reste valide jusqu'à son expiration (courte : 15 min).
// Pour une révocation stricte, il faudrait une table RefreshToken en DB
// (prévu dans une étape future).
async function logout(req, res) {
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
  res.status(204).end();
}

// GET /api/auth/me
// Nécessite d'être protégé par le middleware `authenticate` qui pose req.user.
async function me(req, res) {
  res.status(200).json({ user: req.user });
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
};
