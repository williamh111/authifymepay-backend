// -----------------------------------------------------------------------------
// src/server.js
// Point d'entrée de l'API AuthifyMe Pay.
//
// Rôle : instancier l'application Express, brancher les middlewares globaux
// (sécurité, CORS, parsing, cookies, rate limit, logs), monter les routes et
// démarrer le serveur.
//
// Ordre des middlewares (important) :
//   1. helmet        — en-têtes de sécurité (posés même sur 404/500)
//   2. cors          — contrôle des origines
//   3. express.json  — parsing body JSON
//   4. cookie-parser — parsing des cookies (refresh token)
//   5. morgan        — logs HTTP
//   6. rate limiter  — global sur /api
//   7. routes        — /api/health, /api/auth/*
//   8. 404 handler
//   9. error handler (à 4 arguments, OBLIGATOIRE en dernier)
// -----------------------------------------------------------------------------

'use strict';

// Chargement des variables d'environnement depuis .env, AVANT toute lecture
// de process.env (sinon les valeurs par défaut seraient utilisées).
require('dotenv').config();

const path = require('node:path');
const fs = require('node:fs');

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/auth.routes');
const candidatesRoutes = require('./routes/candidates.routes');
const companiesRoutes = require('./routes/companies.routes');
const jobsRoutes = require('./routes/jobs.routes');
const articlesRoutes = require('./routes/articles.routes');
const appointmentsRoutes = require('./routes/appointments.routes');
const contactRoutes = require('./routes/contact.routes');
const statsRoutes = require('./routes/stats.routes');
const adminRoutes = require('./routes/admin.routes');
const legacyRoutes = require('./routes/legacy.routes');
const { generalApiLimiter } = require('./middlewares/rateLimit');
const { AppError } = require('./utils/errors');

// -----------------------------------------------------------------------------
// Configuration
// -----------------------------------------------------------------------------

const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = Number(process.env.PORT) || 3000;

const CORS_ORIGIN = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// -----------------------------------------------------------------------------
// Application Express
// -----------------------------------------------------------------------------

const app = express();

app.disable('x-powered-by');

// Nécessaire derrière un reverse proxy (Heroku, Nginx, etc.) pour que
// express-rate-limit voie la vraie IP client dans X-Forwarded-For.
// En local on reste à false. À passer à `true` ou `'loopback'` en prod.
app.set('trust proxy', false);

// En-têtes HTTP de sécurité (XSS, clickjacking, MIME sniff, HSTS...).
//
// CSP désactivée en dev uniquement : le front legacy de /references contient
// beaucoup de scripts inline, styles inline, images base64, tags GTM/GA4,
// Crisp chatbot, Google Fonts... Une CSP stricte les bloquerait tous.
// En PROD, si on migre le front vers un bundle moderne, on remettra une
// CSP restrictive (avec nonces ou hashes).
//
// crossOriginResourcePolicy "cross-origin" : autorise le chargement des
// fonts/assets externes (Google Fonts, logos partenaires en base64 inline
// fonctionnent déjà, mais les fetchs externes ont besoin de ce flag).
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS : liste blanche d'origines depuis .env. Sinon, cross-origin bloqué.
app.use(
  cors({
    origin: CORS_ORIGIN.length > 0 ? CORS_ORIGIN : false,
    credentials: true,
  })
);

// Parsing body JSON / urlencoded, avec une limite stricte anti-abus.
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// Parsing des cookies : le refresh token arrive dans un cookie HttpOnly
// et on doit pouvoir le lire via req.cookies.
app.use(cookieParser());

// Logs HTTP.
app.use(morgan(NODE_ENV === 'production' ? 'combined' : 'dev'));

// Rate limit global sur tout /api (100 req / 15 min / IP). Les limiters
// plus stricts (login, register) s'appliquent en plus sur leurs routes.
app.use('/api', generalApiLimiter);

// -----------------------------------------------------------------------------
// Routes
// -----------------------------------------------------------------------------

// Health check (monitoring, load balancer, CI).
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// API REST propre.
app.use('/api/auth', authRoutes);
app.use('/api/candidates', candidatesRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/articles', articlesRoutes);
app.use('/api/admin', adminRoutes);

// Fichiers uploadés (CV), servis en statique read-only.
// Helmet est déjà passé au-dessus ; on ajoute un en-tête de sécurité
// supplémentaire pour forcer download/inline propre des PDF.
app.use(
  '/uploads/cvs',
  express.static(path.join(process.cwd(), 'uploads', 'cvs'), {
    index: false,
    fallthrough: true,
    setHeaders: (res) => {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

// Cover images d'articles — JPG/PNG/WebP, content-type laissé à express
// (basé sur l'extension), nosniff pour la sécurité.
app.use(
  '/uploads/articles',
  express.static(path.join(process.cwd(), 'uploads', 'articles'), {
    index: false,
    fallthrough: true,
    maxAge: '7d',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

// Shims de compatibilité avec le front existant (dossier /references).
// Monté à la racine car les URLs front sont historiques /send-*.php.
// IMPORTANT : doit rester AVANT express.static(references) pour que les
// requêtes POST /send-booking.php soient routées vers le shim et non pas
// servies comme fichier PHP brut (fuite de code source potentielle !).
app.use('/', legacyRoutes);

// -----------------------------------------------------------------------------
// Dashboard admin React (build Vite servi en statique)
//
// En dev, Richard utilise directement Vite sur :5173 (proxy vers :3000).
// En prod, `npm run admin:build` produit admin/dist/, qu'Express sert ici.
//
//   /admin                 → index.html (via fallback SPA)
//   /admin/login           → index.html (React Router prend le relais)
//   /admin/dashboard       → idem
//   /admin/assets/<hash>.* → servi en statique avec cache long
//
// Si le build n'a pas encore été exécuté (admin/dist absent), on laisse
// passer au 404 pour que le message soit explicite plutôt qu'un crash.
// -----------------------------------------------------------------------------
const ADMIN_DIST = path.join(process.cwd(), 'admin', 'dist');
const ADMIN_INDEX = path.join(ADMIN_DIST, 'index.html');

app.use(
  '/admin',
  express.static(ADMIN_DIST, {
    index: false, // le fallback SPA s'en charge
    maxAge: '1y', // les assets ont un hash, on peut cacher longtemps
    setHeaders: (res, filePath) => {
      // index.html ne doit JAMAIS être caché (sinon on ne voit pas les nouveaux builds).
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

// Fallback SPA : toute URL /admin ou /admin/<anything> non-assets sert
// index.html. React Router (basename="/admin") prend le relais côté client.
app.get(/^\/admin(?:\/.*)?$/, (req, res, next) => {
  if (fs.existsSync(ADMIN_INDEX)) {
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(ADMIN_INDEX);
  }
  return next(); // build pas encore fait → tombe sur le 404
});

// GARDE ANTI-FUITE PHP : toute requête *.php qui arrive jusqu'ici n'a PAS
// été gérée par le shim (ex : admin-bookings.php, reminder-cron.php).
// Sans cette protection, express.static renverrait le contenu brut du
// fichier et exposerait le code source PHP. On renvoie un 404 propre.
app.use((req, res, next) => {
  if (req.path.toLowerCase().endsWith('.php')) {
    return res.status(404).json({
      error: 'Not Found',
      code: 'NOT_FOUND',
      message: `La ressource ${req.originalUrl} n'est pas accessible.`,
    });
  }
  return next();
});

// -----------------------------------------------------------------------------
// Service statique du front legacy (dossier /references).
//
// Permet d'accéder à http://localhost:3000/, /reserver.html,
// /candidature-spontanee.html, /offre.html, /info.html, etc. sans
// avoir à déployer le front séparément.
//
// IMPORTANT :
//   - Monté APRÈS /api/* et les shims /send-*.php : ces routes prennent
//     précédence et ne sont jamais servies en statique (risque de fuite
//     de code PHP).
//   - extensions: ['html'] permet /reserver → /reserver.html.
//   - index: 'index.html' sert la home sur GET /.
// -----------------------------------------------------------------------------
const REFERENCES_DIR = path.join(process.cwd(), 'references');
app.use(
  express.static(REFERENCES_DIR, {
    index: 'index.html',
    extensions: ['html'],
    fallthrough: true,
  })
);

// -----------------------------------------------------------------------------
// Gestion des erreurs (toujours APRÈS les routes)
// -----------------------------------------------------------------------------

// 404 : content negotiation — HTML pour les navigateurs, JSON pour les API.
app.use((req, res) => {
  const wantsHtml =
    req.accepts(['html', 'json']) === 'html' || req.method === 'GET';
  if (wantsHtml) {
    return res.status(404).type('html').send(`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>404 — Page introuvable | AuthifyMe Pay</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background:#091a2a; color:#fff; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; text-align:center; padding:2rem; }
  .wrap { max-width: 520px; }
  h1 { font-size: 5rem; margin: 0; color:#c9a84c; font-weight: 300; }
  h2 { font-size: 1.5rem; margin: .5rem 0 1.5rem; font-weight: 400; }
  p { opacity:.8; line-height:1.6; }
  a { color:#c9a84c; text-decoration: none; border-bottom: 1px solid #c9a84c; }
  a:hover { opacity:.8; }
</style>
</head>
<body>
  <div class="wrap">
    <h1>404</h1>
    <h2>Page introuvable</h2>
    <p>La page <code>${req.originalUrl}</code> n'existe pas sur ce serveur.</p>
    <p><a href="/">← Retour à l'accueil</a></p>
  </div>
</body>
</html>`);
  }
  return res.status(404).json({
    error: 'Not Found',
    code: 'NOT_FOUND',
    message: `La route ${req.method} ${req.originalUrl} n'existe pas.`,
  });
});

// Gestionnaire d'erreur centralisé.
// La signature à 4 arguments est obligatoire pour qu'Express reconnaisse
// ce middleware comme un handler d'erreur.
app.use((err, req, res, _next) => {
  // Erreurs applicatives typées (AuthError, ValidationError, ConflictError...)
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: err.name,
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Erreurs non anticipées : on log complet côté serveur, mais on ne
  // divulgue rien de sensible côté client en production.
  console.error('[ERREUR NON GÉRÉE]', err);

  const status = err.status || 500;
  res.status(status).json({
    error: status === 500 ? 'Internal Server Error' : err.name || 'Error',
    code: 'INTERNAL_ERROR',
    message:
      NODE_ENV === 'production' && status === 500
        ? 'Une erreur interne est survenue.'
        : err.message,
  });
});

// -----------------------------------------------------------------------------
// Démarrage du serveur HTTP
// -----------------------------------------------------------------------------

// On n'écoute pas si le module est importé (ex : test automatisé).
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(
      `[AuthifyMe Pay API] Serveur lancé sur http://localhost:${PORT} (env: ${NODE_ENV})`
    );
  });
}

module.exports = app;
