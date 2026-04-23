// -----------------------------------------------------------------------------
// src/routes/candidates.routes.js
// Routes /api/candidates/*
// -----------------------------------------------------------------------------

'use strict';

const express = require('express');

const ctrl = require('../controllers/candidates.controller');
const authenticate = require('../middlewares/authenticate');
const requireRole = require('../middlewares/requireRole');
const validate = require('../middlewares/validate');
const { uploadSingleCv } = require('../middlewares/upload');
const { publicWriteLimiter } = require('../middlewares/rateLimit');
const { Role } = require('../constants/enums');
const {
  createCandidateSchema,
  updateCandidateSchema,
  listCandidatesQuerySchema,
} = require('../validation/candidates.schemas');

const router = express.Router();

// POST /api/candidates — public (rate-limité) ou auth
router.post('/', publicWriteLimiter, validate(createCandidateSchema), ctrl.create);

// GET /api/candidates — ADMIN only
router.get(
  '/',
  authenticate,
  requireRole(Role.ADMIN),
  validate(listCandidatesQuerySchema, 'query'),
  ctrl.list
);

// GET /api/candidates/me — CANDIDATE connecté
router.get('/me', authenticate, requireRole(Role.CANDIDATE), ctrl.me);

// GET /api/candidates/:id — ADMIN ou owner
router.get('/:id', authenticate, ctrl.getOne);

// PUT /api/candidates/:id — ADMIN ou owner
router.put('/:id', authenticate, validate(updateCandidateSchema), ctrl.update);

// DELETE /api/candidates/:id — droit à l'oubli RGPD
router.delete('/:id', authenticate, ctrl.remove);

// POST /api/candidates/:id/cv — upload CV (multer)
router.post('/:id/cv', authenticate, uploadSingleCv, ctrl.uploadCv);

module.exports = router;
