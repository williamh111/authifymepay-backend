// -----------------------------------------------------------------------------
// src/services/candidates.service.js
// Logique métier des profils candidats.
// -----------------------------------------------------------------------------

'use strict';

const prisma = require('../database/client');
const { NotFoundError, ConflictError } = require('../utils/errors');
const { Role } = require('../constants/enums');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

// Crée un profil candidat, optionnellement lié à un User existant ou
// auto-créant un User CANDIDATE (sans passwordHash) à partir de l'email.
// `data` doit contenir email + champs du schema Candidate + consentRgpd=true.
async function createCandidate({ email, consentRgpd, ...candidateData }, { authUserId } = {}) {
  if (!consentRgpd) {
    // Garde-fou redondant avec le schéma Zod — sécurité en profondeur.
    throw new ConflictError('Consentement RGPD manquant.');
  }

  // 1. User : auth OU upsert basé sur l'email.
  let userId = authUserId;
  if (!userId) {
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, role: Role.CANDIDATE }, // passwordHash null → compte à activer plus tard
    });
    userId = user.id;

    // Si ce User a déjà un profil Candidate, on refuse la création.
    const existing = await prisma.candidate.findUnique({ where: { userId } });
    if (existing) {
      throw new ConflictError('Un profil candidat existe déjà pour cet email.');
    }
  }

  return prisma.candidate.create({
    data: {
      userId,
      ...candidateData,
      consentRgpd: true,
      consentDate: new Date(),
    },
  });
}

async function listCandidates(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const { roleType, experienceMin, workMode, availability } = query;

  const where = {};
  if (roleType) where.roleType = roleType;
  if (workMode) where.workMode = workMode;
  if (availability) where.availability = availability;
  if (Number.isFinite(experienceMin)) where.experienceYears = { gte: experienceMin };

  const [data, total] = await Promise.all([
    prisma.candidate.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.candidate.count({ where }),
  ]);

  return { data, pagination: buildPaginationMeta(page, limit, total) };
}

async function getCandidateById(id) {
  const candidate = await prisma.candidate.findUnique({ where: { id } });
  if (!candidate) throw new NotFoundError('Candidat introuvable.');
  return candidate;
}

async function getCandidateByUserId(userId) {
  return prisma.candidate.findUnique({ where: { userId } });
}

async function updateCandidate(id, data) {
  await getCandidateById(id); // throw 404 si inexistant
  return prisma.candidate.update({ where: { id }, data });
}

async function deleteCandidate(id) {
  await getCandidateById(id);
  // onDelete: Cascade sur User → supprime aussi l'Appointment et le lien.
  // Mais ici on supprime juste le Candidate ; le User reste (il peut exister
  // sans profil candidat). Pour un vrai droit à l'oubli RGPD, on passera
  // plutôt par DELETE /api/users/:id quand cet endpoint existera.
  return prisma.candidate.delete({ where: { id } });
}

async function setCandidateCv(id, cvUrl) {
  await getCandidateById(id);
  return prisma.candidate.update({ where: { id }, data: { cvUrl } });
}

module.exports = {
  createCandidate,
  listCandidates,
  getCandidateById,
  getCandidateByUserId,
  updateCandidate,
  deleteCandidate,
  setCandidateCv,
};
