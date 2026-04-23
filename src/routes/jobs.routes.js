// -----------------------------------------------------------------------------
// src/routes/jobs.routes.js
// Routes /api/jobs/*
//
// Lecture publique (listing + détail). Écriture réservée ADMIN/COMPANY.
// La candidature /apply est publique mais rate-limitée (anti-spam).
// -----------------------------------------------------------------------------

'use strict';

const express = require('express');

const ctrl = require('../controllers/jobs.controller');
const authenticate = require('../middlewares/authenticate');
const requireRole = require('../middlewares/requireRole');
const validate = require('../middlewares/validate');
const { publicWriteLimiter } = require('../middlewares/rateLimit');
const { Role } = require('../constants/enums');
const {
  createJobSchema,
  updateJobSchema,
  listJobsQuerySchema,
  applyToJobSchema,
} = require('../validation/jobs.schemas');

const router = express.Router();

// --- Routes publiques -----------------------------------------------------
router.get('/', validate(listJobsQuerySchema, 'query'), ctrl.list);
router.get('/:id', ctrl.getOne);

// POST /api/jobs/:id/apply — public (rate-limité)
router.post('/:id/apply', publicWriteLimiter, validate(applyToJobSchema), ctrl.apply);

// --- Routes protégées ADMIN/COMPANY ---------------------------------------
router.post(
  '/',
  authenticate,
  requireRole(Role.ADMIN, Role.COMPANY),
  validate(createJobSchema),
  ctrl.create
);
router.put(
  '/:id',
  authenticate,
  requireRole(Role.ADMIN, Role.COMPANY),
  validate(updateJobSchema),
  ctrl.update
);
router.delete('/:id', authenticate, requireRole(Role.ADMIN, Role.COMPANY), ctrl.remove);

module.exports = router;
