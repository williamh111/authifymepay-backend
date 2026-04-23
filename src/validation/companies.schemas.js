// -----------------------------------------------------------------------------
// src/validation/companies.schemas.js
// Schémas Zod pour /api/companies/*
// -----------------------------------------------------------------------------

'use strict';

const { z } = require('zod');

const siretSchema = z
  .string()
  .trim()
  .regex(/^\d{14}$/, 'SIRET invalide (14 chiffres attendus).')
  .optional()
  .nullable();

const companyFields = {
  companyName: z.string().trim().min(1, "Nom de l'entreprise requis.").max(200),
  siret: siretSchema,
  sector: z.string().trim().max(120).optional().nullable(),
  contactName: z.string().trim().min(1, 'Nom du contact requis.').max(120),
  contactPhone: z.string().trim().min(10, 'Téléphone invalide.').max(20),
};

const createCompanySchema = z.object({
  ...companyFields,
  // userId optionnel : si fourni, le Company sera lié à un User existant.
  userId: z.string().cuid().optional().nullable(),
});

const updateCompanySchema = z
  .object({
    companyName: companyFields.companyName.optional(),
    siret: companyFields.siret,
    sector: companyFields.sector,
    contactName: companyFields.contactName.optional(),
    contactPhone: companyFields.contactPhone.optional(),
  })
  .strict();

const listCompaniesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  sector: z.string().trim().max(120).optional(),
});

module.exports = {
  createCompanySchema,
  updateCompanySchema,
  listCompaniesQuerySchema,
};
