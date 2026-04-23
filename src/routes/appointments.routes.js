// -----------------------------------------------------------------------------
// src/routes/appointments.routes.js
// Routes /api/appointments/*
// -----------------------------------------------------------------------------

'use strict';

const express = require('express');

const ctrl = require('../controllers/appointments.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { appointmentsPublicLimiter, publicWriteLimiter } = require('../middlewares/rateLimit');
const {
  availableQuerySchema,
  createAppointmentSchema,
  updateAppointmentSchema,
  listAppointmentsQuerySchema,
} = require('../validation/appointments.schemas');

const router = express.Router();

// --- Public ---------------------------------------------------------------
router.get(
  '/available',
  appointmentsPublicLimiter,
  validate(availableQuerySchema, 'query'),
  ctrl.getAvailable
);

// Création : AUTH optionnelle. On essaie d'authentifier mais on ne bloque pas.
function optionalAuthenticate(req, res, next) {
  if (!req.headers.authorization) return next();
  return authenticate(req, res, next);
}

router.post(
  '/',
  publicWriteLimiter,
  optionalAuthenticate,
  validate(createAppointmentSchema),
  ctrl.create
);

// --- Auth requis ----------------------------------------------------------
router.get(
  '/',
  authenticate,
  validate(listAppointmentsQuerySchema, 'query'),
  ctrl.list
);
router.get('/:id', authenticate, ctrl.getOne);
router.get('/:id/ics', authenticate, ctrl.getIcs);
router.put('/:id', authenticate, validate(updateAppointmentSchema), ctrl.update);
router.delete('/:id', authenticate, ctrl.cancel);

module.exports = router;
