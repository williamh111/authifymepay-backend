// -----------------------------------------------------------------------------
// src/validation/jobs.schemas.js
// Schémas Zod pour /api/jobs/* (public) et /api/admin/jobs/* (admin).
//
// Note : status (recrutement) et publicationStatus (site) sont 2 champs
// orthogonaux. Une offre est visible publiquement si publicationStatus
// = "PUBLISHED" ET status = "OPEN".
// -----------------------------------------------------------------------------

'use strict';

const { z } = require('zod');
const { RoleType, JobStatus, PublicationStatus } = require('../constants/enums');

const ROLETYPE_VALUES = Object.values(RoleType);
const STATUS_VALUES = Object.values(JobStatus);
const PUB_STATUS_VALUES = Object.values(PublicationStatus);

const jobFields = {
  title: z.string().trim().min(5, 'Titre trop court (5 caractères min).').max(200),
  description: z.string().trim().min(50, 'Description trop courte (50 caractères min).').max(10_000),
  missions: z.string().trim().max(10_000).optional().nullable(),
  profile: z.string().trim().max(10_000).optional().nullable(),
  keyPoints: z.string().trim().max(10_000).optional().nullable(),
  whyJoin: z.string().trim().max(10_000).optional().nullable(),
  roleType: z.string().refine((v) => ROLETYPE_VALUES.includes(v), {
    message: `roleType invalide. Valeurs : ${ROLETYPE_VALUES.join(', ')}.`,
  }),
  experienceRequired: z.string().trim().min(1).max(80).optional().nullable(),
  level: z.string().trim().max(80).optional().nullable(),
  contractType: z.string().trim().max(80).optional().nullable(),
  salaryMin: z.coerce.number().int().min(0).max(10_000_000).optional().nullable(),
  salaryMax: z.coerce.number().int().min(0).max(10_000_000).optional().nullable(),
  salaryDisplay: z.string().trim().max(120).optional().nullable(),
  location: z.string().trim().min(1, 'Localisation requise.').max(200),
  remoteAllowed: z.coerce.boolean().optional(),
  status: z
    .string()
    .refine((v) => STATUS_VALUES.includes(v), {
      message: `status invalide. Valeurs : ${STATUS_VALUES.join(', ')}.`,
    })
    .optional(),
  publicationStatus: z
    .string()
    .refine((v) => PUB_STATUS_VALUES.includes(v), {
      message: `publicationStatus invalide. Valeurs : ${PUB_STATUS_VALUES.join(', ')}.`,
    })
    .optional(),
  companyId: z.string().cuid().optional().nullable(),
};

// Création — experienceRequired devient optionnel ici (les fiches admin
// peuvent renseigner uniquement `level` à la place).
const createJobSchema = z.object(jobFields).strict();

// Update — tout est optionnel.
const updateJobSchema = z
  .object({
    title: jobFields.title.optional(),
    description: jobFields.description.optional(),
    missions: jobFields.missions,
    profile: jobFields.profile,
    keyPoints: jobFields.keyPoints,
    whyJoin: jobFields.whyJoin,
    roleType: jobFields.roleType.optional(),
    experienceRequired: jobFields.experienceRequired,
    level: jobFields.level,
    contractType: jobFields.contractType,
    salaryMin: jobFields.salaryMin,
    salaryMax: jobFields.salaryMax,
    salaryDisplay: jobFields.salaryDisplay,
    location: jobFields.location.optional(),
    remoteAllowed: jobFields.remoteAllowed,
    status: jobFields.status,
    publicationStatus: jobFields.publicationStatus,
    companyId: jobFields.companyId,
  })
  .strict();

// Listing public : par défaut on filtre sur publicationStatus=PUBLISHED + status=OPEN.
// L'admin peut surcharger avec ?status= et ?publicationStatus= pour voir les drafts.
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
  publicationStatus: z
    .string()
    .refine((v) => PUB_STATUS_VALUES.includes(v), { message: 'publicationStatus invalide.' })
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
