// -----------------------------------------------------------------------------
// src/routes/contact.routes.js
// Route POST /api/contact
// -----------------------------------------------------------------------------

'use strict';

const express = require('express');

const ctrl = require('../controllers/contact.controller');
const authenticate = require('../middlewares/authenticate');
const requireRole = require('../middlewares/requireRole');
const validate = require('../middlewares/validate');
const { contactLimiter } = require('../middlewares/rateLimit');
const { Role } = require('../constants/enums');
const {
  contactSchema,
  listContactsQuerySchema,
  updateContactHandledSchema,
} = require('../validation/contact.schemas');

const router = express.Router();

// POST /api/contact — public (rate-limité)
router.post('/', contactLimiter, validate(contactSchema), ctrl.create);

// --- Admin ---------------------------------------------------------------
router.get(
  '/',
  authenticate,
  requireRole(Role.ADMIN),
  validate(listContactsQuerySchema, 'query'),
  ctrl.list
);

router.get('/:id', authenticate, requireRole(Role.ADMIN), ctrl.getOne);

router.patch(
  '/:id',
  authenticate,
  requireRole(Role.ADMIN),
  validate(updateContactHandledSchema),
  ctrl.updateHandled
);

module.exports = router;
