// -----------------------------------------------------------------------------
// src/routes/auth.routes.js
// Routes /api/auth/*
//
// Chaque route est volontairement courte : elle ne fait qu'assembler
// (middlewares + controller) dans le bon ordre. Aucune logique ici.
//
// Ordre des middlewares :
//   1. rate limit   → rejette très tôt les IP abusives ;
//   2. validate     → rejette les payloads malformés avant la DB ;
//   3. authenticate → pour /me uniquement (pose req.user) ;
//   4. controller   → logique HTTP mince, délègue au service.
// -----------------------------------------------------------------------------

'use strict';

const express = require('express');

const controller = require('../controllers/auth.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { registerLimiter, loginLimiter } = require('../middlewares/rateLimit');
const { registerSchema, loginSchema } = require('../validation/auth.schemas');

const router = express.Router();

router.post('/register', registerLimiter, validate(registerSchema), controller.register);

router.post('/login', loginLimiter, validate(loginSchema), controller.login);

router.post('/refresh', controller.refresh);

router.post('/logout', controller.logout);

// Route de test / utilitaire : renvoie l'utilisateur courant d'après le JWT.
// Protégée par `authenticate` — 401 si pas de token valide.
router.get('/me', authenticate, controller.me);

module.exports = router;
