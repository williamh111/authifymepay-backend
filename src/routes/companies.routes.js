// -----------------------------------------------------------------------------
// src/routes/companies.routes.js
// Routes /api/companies/*
// -----------------------------------------------------------------------------

'use strict';

const express = require('express');

const ctrl = require('../controllers/companies.controller');
const authenticate = require('../middlewares/authenticate');
const requireRole = require('../middlewares/requireRole');
const validate = require('../middlewares/validate');
const { Role } = require('../constants/enums');
const {
  createCompanySchema,
  updateCompanySchema,
  listCompaniesQuerySchema,
} = require('../validation/companies.schemas');

const router = express.Router();

// Toutes les routes companies nécessitent auth.
router.use(authenticate);

// POST /api/companies — ADMIN only (saisie manuelle)
router.post('/', requireRole(Role.ADMIN), validate(createCompanySchema), ctrl.create);

// GET /api/companies — ADMIN only
router.get('/', requireRole(Role.ADMIN), validate(listCompaniesQuerySchema, 'query'), ctrl.list);

// GET /api/companies/:id — ADMIN ou la company elle-même
router.get('/:id', ctrl.getOne);

// PUT /api/companies/:id — ADMIN ou la company elle-même
router.put('/:id', validate(updateCompanySchema), ctrl.update);

// DELETE /api/companies/:id — ADMIN only
router.delete('/:id', requireRole(Role.ADMIN), ctrl.remove);

module.exports = router;
