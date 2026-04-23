// -----------------------------------------------------------------------------
// src/validation/candidates.schemas.js
// Schémas Zod pour les endpoints /api/candidates/*
// -----------------------------------------------------------------------------

'use strict';

const { z } = require('zod');
const { RoleType, WorkMode, Availability } = require('../constants/enums');

const ROLETYPE_VALUES = Object.values(RoleType);
const WORKMODE_VALUES = Object.values(WorkMode);
const AVAILABILITY_VALUES = Object.values(Availability);

// Téléphone FR : accepte +33, 0033 ou 0 initial + 9 chiffres.
// Volontairement permissif sur les séparateurs (le service nettoiera).
const phoneSchema = z.string().trim().min(10, 'Téléphone invalide.').max(20, 'Téléphone invalide.');

const emailSchema = z.string().trim().toLowerCase().email('Email invalide.');

// Partage commun pour create/update des champs "métier".
const candidateFields = {
  firstName: z.string().trim().min(1, 'Prénom requis.').max(80),
  lastName: z.string().trim().min(1, 'Nom requis.').max(80),
  phone: phoneSchema,
  roleType: z.string().refine((v) => ROLETYPE_VALUES.includes(v), {
    message: `roleType invalide. Valeurs : ${ROLETYPE_VALUES.join(', ')}.`,
  }),
  experienceYears: z.coerce.number().int().min(0).max(60),
  salaryExpectedMin: z.coerce.number().int().min(0).max(10_000_000).optional().nullable(),
  salaryExpectedMax: z.coerce.number().int().min(0).max(10_000_000).optional().nullable(),
  salaryRangeRaw: z.string().trim().max(120).optional().nullable(),
  workMode: z.string().refine((v) => WORKMODE_VALUES.includes(v), {
    message: `workMode invalide. Valeurs : ${WORKMODE_VALUES.join(', ')}.`,
  }),
  locationPreference: z.string().trim().max(200).optional().nullable(),
  availability: z.string().refine((v) => AVAILABILITY_VALUES.includes(v), {
    message: `availability invalide. Valeurs : ${AVAILABILITY_VALUES.join(', ')}.`,
  }),
  linkedin: z.string().trim().url('URL LinkedIn invalide.').max(300).optional().nullable(),
  pitch: z.string().trim().max(5000).optional().nullable(),
  currentPosition: z.string().trim().max(200).optional().nullable(),
  contractTypes: z.string().trim().max(300).optional().nullable(),
  levels: z.string().trim().max(300).optional().nullable(),
};

// Création publique (candidature spontanée). consentRgpd OBLIGATOIRE à true.
// On utilise `.refine()` plutôt que `z.literal(true, ...)` pour maîtriser
// entièrement le message d'erreur en français (Zod 4 a changé l'API errorMap).
const createCandidateSchema = z.object({
  ...candidateFields,
  email: emailSchema, // créé un User si non existant
  consentRgpd: z.boolean().refine((v) => v === true, {
    message: 'Le consentement RGPD est obligatoire pour enregistrer le profil.',
  }),
});

// Mise à jour : tous les champs optionnels.
const updateCandidateSchema = z
  .object({
    firstName: candidateFields.firstName.optional(),
    lastName: candidateFields.lastName.optional(),
    phone: candidateFields.phone.optional(),
    roleType: candidateFields.roleType.optional(),
    experienceYears: candidateFields.experienceYears.optional(),
    salaryExpectedMin: candidateFields.salaryExpectedMin,
    salaryExpectedMax: candidateFields.salaryExpectedMax,
    salaryRangeRaw: candidateFields.salaryRangeRaw,
    workMode: candidateFields.workMode.optional(),
    locationPreference: candidateFields.locationPreference,
    availability: candidateFields.availability.optional(),
    linkedin: candidateFields.linkedin,
    pitch: candidateFields.pitch,
    currentPosition: candidateFields.currentPosition,
    contractTypes: candidateFields.contractTypes,
    levels: candidateFields.levels,
  })
  .strict();

const listCandidatesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  roleType: z
    .string()
    .refine((v) => ROLETYPE_VALUES.includes(v), { message: 'roleType invalide.' })
    .optional(),
  experienceMin: z.coerce.number().int().min(0).max(60).optional(),
  workMode: z
    .string()
    .refine((v) => WORKMODE_VALUES.includes(v), { message: 'workMode invalide.' })
    .optional(),
  availability: z
    .string()
    .refine((v) => AVAILABILITY_VALUES.includes(v), { message: 'availability invalide.' })
    .optional(),
});

module.exports = {
  createCandidateSchema,
  updateCandidateSchema,
  listCandidatesQuerySchema,
};
