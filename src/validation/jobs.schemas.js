// -----------------------------------------------------------------------------
// src/validation/jobs.schemas.js
// Schémas Zod pour /api/jobs/*
// -----------------------------------------------------------------------------

'use strict';

const { z } = require('zod');
const { RoleType, JobStatus } = require('../constants/enums');

const ROLETYPE_VALUES = Object.values(RoleType);
const STATUS_VALUES = Object.values(JobStatus);

const jobFields = {
  title: z.string().trim().min(1, 'Titre requis.').max(200),
  description: z.string().trim().min(1, 'Description requise.').max(10_000),
  roleType: z.string().refine((v) => ROLETYPE_VALUES.includes(v), {
    message: `roleType invalide. Valeurs : ${ROLETYPE_VALUES.join(', ')}.`,
  }),
  experienceRequired: z.string().trim().min(1).max(80),
  salaryMin: z.coerce.number().int().min(0).max(10_000_000).optional().nullable(),
  salaryMax: z.coerce.number().int().min(0).max(10_000_000).optional().nullable(),
  location: z.string().trim().min(1, 'Localisation requise.').max(200),
  remoteAllowed: z.coerce.boolean().optional(),
  status: z
    .string()
    .refine((v) => STATUS_VALUES.includes(v), {
      message: `status invalide. Valeurs : ${STATUS_VALUES.join(', ')}.`,
    })
    .optional(),
};

// Création : companyId optionnel (forcé si l'auteur est COMPANY).
const createJobSchema = z.object({
  ...jobFields,
  companyId: z.string().cuid().optional(),
});

const updateJobSchema = z
  .object({
    title: jobFields.title.optional(),
    description: jobFields.description.optional(),
    roleType: jobFields.roleType.optional(),
    experienceRequired: jobFields.experienceRequired.optional(),
    salaryMin: jobFields.salaryMin,
    salaryMax: jobFields.salaryMax,
    location: jobFields.location.optional(),
    remoteAllowed: jobFields.remoteAllowed,
    status: jobFields.status,
  })
  .strict();

// Listing public : par défaut status=OPEN, pagination.
const listJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  roleType: z
    .string()
    .refine((v) => ROLETYPE_VALUES.includes(v), { message: 'roleType invalide.' })
    .optional(),
  location: z.string().trim().max(200).optional(),
  remoteAllowed: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  status: z
    .string()
    .refine((v) => STATUS_VALUES.includes(v), { message: 'status invalide.' })
    .optional(),
});

// Candidature à une offre : champs minimaux. Peut être anonyme.
const applyToJobSchema = z.object({
  firstName: z.string().trim().min(1, 'Prénom requis.').max(80),
  lastName: z.string().trim().min(1, 'Nom requis.').max(80),
  email: z.string().trim().toLowerCase().email('Email invalide.'),
  phone: z.string().trim().max(20).optional().nullable(),
  message: z.string().trim().max(5000).optional().nullable(),
  consentRgpd: z.boolean().refine((v) => v === true, {
    message: 'Le consentement RGPD est obligatoire pour postuler.',
  }),
});

module.exports = {
  createJobSchema,
  updateJobSchema,
  listJobsQuerySchema,
  applyToJobSchema,
};
