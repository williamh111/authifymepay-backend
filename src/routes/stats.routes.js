// -----------------------------------------------------------------------------
// src/routes/stats.routes.js
// Routes /api/stats/* — agrégations pour le dashboard admin.
// Réservé à ADMIN (données métier transverses, pas de scope utilisateur).
// -----------------------------------------------------------------------------

'use strict';

const express = require('express');

const ctrl = require('../controllers/stats.controller');
const authenticate = require('../middlewares/authenticate');
const requireRole = require('../middlewares/requireRole');
const { Role } = require('../constants/enums');

const router = express.Router();

router.get('/dashboard', authenticate, requireRole(Role.ADMIN), ctrl.dashboard);

module.exports = router;
