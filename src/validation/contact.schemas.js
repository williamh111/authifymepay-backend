// -----------------------------------------------------------------------------
// src/validation/contact.schemas.js
// Schémas Zod pour les endpoints /api/contact (public + admin).
// -----------------------------------------------------------------------------

'use strict';

const { z } = require('zod');
const { ContactType } = require('../constants/enums');

const TYPE_VALUES = Object.values(ContactType);

// --- POST /api/contact (public) -------------------------------------------
const contactSchema = z.object({
  firstName: z.string().trim().max(80).optional().nullable(),
  lastName: z.string().trim().max(80).optional().nullable(),
  email: z.string().trim().toLowerCase().email('Email invalide.'),
  subject: z.string().trim().max(200).optional().nullable(),
  message: z.string().trim().min(1, 'Message requis.').max(5000),
  // Honeypot anti-bot : doit rester vide. Si renseigné → on traitera silencieusement.
  website: z.string().max(200).optional().nullable(),
});

// --- GET /api/contact (ADMIN) ---------------------------------------------
// Les query params arrivent tous en string ; Zod coerce ce qu'il faut.
const listContactsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  // handled accepté en "true"/"false" (ce que le front enverra).
  handled: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  type: z
    .string()
    .refine((v) => TYPE_VALUES.includes(v), {
      message: `type invalide. Valeurs : ${TYPE_VALUES.join(', ')}.`,
    })
    .optional(),
});

// --- PATCH /api/contact/:id (ADMIN) ---------------------------------------
const updateContactHandledSchema = z
  .object({
    handled: z.boolean(),
  })
  .strict();

module.exports = {
  contactSchema,
  listContactsQuerySchema,
  updateContactHandledSchema,
};
