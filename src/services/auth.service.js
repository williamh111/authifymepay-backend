// -----------------------------------------------------------------------------
// src/services/auth.service.js
// Logique métier de l'authentification.
//
// Cette couche ne connaît PAS Express (pas de req/res/next). Elle fournit des
// fonctions pures utilisables depuis le controller HTTP, un script CLI, un
// test unitaire, un worker, etc.
//
// Responsabilités :
//   - hacher et vérifier les mots de passe (bcrypt) ;
//   - signer et vérifier les JWT (accessToken + refreshToken) ;
//   - orchestrer register / login / refresh ;
//   - garantir qu'aucune donnée sensible (passwordHash, password) ne sort.
// -----------------------------------------------------------------------------

'use strict';

const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const prisma = require('../database/client');
const { AuthError, ConflictError } = require('../utils/errors');

// --- Configuration (lue une fois au chargement du module) ------------------

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

// Cost factor bcrypt : 12 est un compromis 2026 entre sécurité et latence
// (~250 ms par hash sur une machine moderne). Le relever si le matériel évolue.
const BCRYPT_ROUNDS = 12;

// Fail fast : refuser de démarrer le serveur sans secrets JWT configurés.
// Préférable à un "découvrir le problème en prod" silencieux.
if (!ACCESS_SECRET || !REFRESH_SECRET) {
  throw new Error('JWT_ACCESS_SECRET et JWT_REFRESH_SECRET doivent être définis dans .env');
}

// Hash factice calculé au démarrage, réutilisé pour le défense contre les
// timing attacks lorsqu'un email inconnu est soumis au login (voir loginUser).
// Valeur arbitraire : le hash de la chaîne "timing-attack-defense".
const DUMMY_HASH = bcrypt.hashSync('timing-attack-defense', BCRYPT_ROUNDS);

// --- Primitives cryptographiques -------------------------------------------

async function hashPassword(plain) {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

// Signe un access token. On utilise `sub` (standard JWT) pour l'user id.
function signAccessToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, ACCESS_SECRET, {
    expiresIn: ACCESS_EXPIRES_IN,
  });
}

// Signe un refresh token avec un `tokenFamily` (UUID).
// Ce champ sert à détecter la réutilisation de refresh tokens volés
// si/quand on ajoutera une table RefreshToken en DB (étape future).
function signRefreshToken(user, tokenFamily = crypto.randomUUID()) {
  const token = jwt.sign({ sub: user.id, tokenFamily }, REFRESH_SECRET, {
    expiresIn: REFRESH_EXPIRES_IN,
  });
  return { token, tokenFamily };
}

function verifyAccessToken(token) {
  return jwt.verify(token, ACCESS_SECRET);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, REFRESH_SECRET);
}

// --- Helpers ---------------------------------------------------------------

// Retire `passwordHash` de l'objet user avant toute sortie réseau.
function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash: _ph, ...safe } = user;
  return safe;
}

// Émet la paire access + refresh. Le tokenFamily est transmis tel quel
// si on est en phase de refresh (pour conserver le lien généalogique).
function issueTokens(user, tokenFamily) {
  const accessToken = signAccessToken(user);
  const refresh = signRefreshToken(user, tokenFamily);
  return {
    accessToken,
    refreshToken: refresh.token,
    tokenFamily: refresh.tokenFamily,
  };
}

// --- Cas d'usage -----------------------------------------------------------

// Inscription. Crée un User + renvoie les tokens associés.
async function registerUser({ email, password, role }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ConflictError('Un compte existe déjà avec cet email.');
  }
  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: { email, passwordHash, role },
  });
  return { user: sanitizeUser(user), tokens: issueTokens(user) };
}

// Connexion. Défense contre le timing attack : on appelle TOUJOURS bcrypt
// (même si l'email n'existe pas) pour que le temps de réponse ne révèle pas
// l'existence ou non d'un compte.
async function loginUser({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const hashToCompare = user?.passwordHash ?? DUMMY_HASH;
  const passwordOk = await verifyPassword(password, hashToCompare);

  if (!user || !user.passwordHash || !passwordOk) {
    // Log volontairement minimal — JAMAIS le mot de passe soumis.
    console.warn(`[AUTH] Tentative de login échouée pour email="${email}"`);
    throw new AuthError('Identifiants invalides.');
  }

  return { user: sanitizeUser(user), tokens: issueTokens(user) };
}

// Rafraîchissement. Vérifie le refresh token reçu, récupère l'utilisateur,
// ré-émet une nouvelle paire de tokens (rotation implicite).
async function refreshTokens(refreshToken) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AuthError('Refresh token expiré.');
    }
    throw new AuthError('Refresh token invalide.');
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user) throw new AuthError('Utilisateur introuvable.');

  // On conserve le même `tokenFamily` au refresh : utile le jour où la
  // détection de réutilisation sera ajoutée (toute la famille sera révoquée).
  return {
    user: sanitizeUser(user),
    tokens: issueTokens(user, payload.tokenFamily),
  };
}

module.exports = {
  // Primitives (exportées pour les tests et scripts admin)
  hashPassword,
  verifyPassword,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  // Cas d'usage (utilisés par le controller)
  registerUser,
  loginUser,
  refreshTokens,
  // Helpers
  sanitizeUser,
};
