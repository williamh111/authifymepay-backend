// -----------------------------------------------------------------------------
// src/validation/appointments.schemas.js
// Schémas Zod pour /api/appointments/*
// -----------------------------------------------------------------------------

'use strict';

const { z } = require('zod');
const { AppointmentType, AppointmentStatus } = require('../constants/enums');

const TYPE_VALUES = Object.values(AppointmentType);
const STATUS_VALUES = Object.values(AppointmentStatus);

// YYYY-MM-DD strict.
const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide (format YYYY-MM-DD attendu).');

// Créneaux disponibles : GET /api/appointments/available
const availableQuerySchema = z.object({
  date: dateStringSchema,
  duration: z.coerce.number().int().min(10).max(240).optional(),
});

// Création : auth OU invité (email + nom requis si pas d'auth).
// On valide les deux cas avec .refine() final.
const createAppointmentSchema = z
  .object({
    type: z.string().refine((v) => TYPE_VALUES.includes(v), {
      message: `type invalide. Valeurs : ${TYPE_VALUES.join(', ')}.`,
    }),
    scheduledAt: z.string().datetime({ message: 'scheduledAt doit être une date ISO 8601.' }),
    durationMinutes: z.coerce.number().int().min(10).max(240).optional(),
    notes: z.string().trim().max(2000).optional().nullable(),

    // Champs invité — requis si non authentifié (vérifié par le contrôleur).
    email: z.string().trim().toLowerCase().email('Email invalide.').optional(),
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    phone: z.string().trim().max(20).optional().nullable(),
    consentRgpd: z.boolean().optional(),
  })
  .strict();

const updateAppointmentSchema = z
  .object({
    type: z
      .string()
      .refine((v) => TYPE_VALUES.includes(v), { message: 'type invalide.' })
      .optional(),
    scheduledAt: z.string().datetime().optional(),
    durationMinutes: z.coerce.number().int().min(10).max(240).optional(),
    status: z
      .string()
      .refine((v) => STATUS_VALUES.includes(v), { message: 'status invalide.' })
      .optional(),
    notes: z.string().trim().max(2000).optional().nullable(),
  })
  .strict();

// GET /api/appointments — pagination + filtres (admin: tous, user: les siens)
const listAppointmentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
  status: z
    .string()
    .refine((v) => STATUS_VALUES.includes(v), {
      message: `status invalide. Valeurs : ${STATUS_VALUES.join(', ')}.`,
    })
    .optional(),
});

module.exports = {
  availableQuerySchema,
  createAppointmentSchema,
  updateAppointmentSchema,
  listAppointmentsQuerySchema,
};
