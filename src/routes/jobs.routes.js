// -----------------------------------------------------------------------------
// src/routes/jobs.routes.js
// Routes /api/jobs/* — listing public, détail par slug, candidature.
// Le CRUD admin est dans src/routes/admin.routes.js (/api/admin/jobs/*).
// -----------------------------------------------------------------------------

'use strict';

const express = require('express');

const ctrl = require('../controllers/jobs.controller');
const validate = require('../middlewares/validate');
const { publicWriteLimiter } = require('../middlewares/rateLimit');
const {
  listJobsQuerySchema,
  applyToJobSchema,
} = require('../validation/jobs.schemas');

const router = express.Router();

// Listing public — uniquement les offres PUBLISHED + OPEN par défaut.
router.get('/', validate(listJobsQuerySchema, 'query'), ctrl.listPublic);

// Candidature à une offre — publique, rate-limitée, par ID (cuid).
// IMPORTANT : déclarée AVANT /:slug pour éviter qu'apply soit interprété
// comme un slug. Express matche dans l'ordre, donc /:id/apply passera bien
// avant /:slug.
router.post('/:id/apply', publicWriteLimiter, validate(applyToJobSchema), ctrl.apply);

// Détail public par slug — 404 si DRAFT.
router.get('/:slug', ctrl.getPublicBySlug);

module.exports = router;
