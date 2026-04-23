// -----------------------------------------------------------------------------
// src/services/jobs.service.js
// Logique métier des offres d'emploi et des candidatures aux offres.
// -----------------------------------------------------------------------------

'use strict';

const prisma = require('../database/client');
const { NotFoundError, ForbiddenError } = require('../utils/errors');
const { JobStatus, Role } = require('../constants/enums');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

// Sélection "safe" de Company à embarquer dans un Job public :
// on expose le nom et le secteur, JAMAIS le téléphone / SIRET.
const PUBLIC_COMPANY_SELECT = {
  id: true,
  companyName: true,
  sector: true,
};

async function listJobs(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const { roleType, location, remoteAllowed, status } = query;

  const where = {};
  // Par défaut on ne remonte QUE les offres OPEN sur le listing public.
  where.status = status || JobStatus.OPEN;
  if (roleType) where.roleType = roleType;
  if (location) where.location = { contains: location };
  if (typeof remoteAllowed === 'boolean') where.remoteAllowed = remoteAllowed;

  const [data, total] = await Promise.all([
    prisma.job.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { company: { select: PUBLIC_COMPANY_SELECT } },
    }),
    prisma.job.count({ where }),
  ]);

  return { data, pagination: buildPaginationMeta(page, limit, total) };
}

async function getJobById(id) {
  const job = await prisma.job.findUnique({
    where: { id },
    include: { company: { select: PUBLIC_COMPANY_SELECT } },
  });
  if (!job) throw new NotFoundError('Offre introuvable.');
  return job;
}

// Création : ADMIN → companyId libre, COMPANY → forcé à sa propre company.
async function createJob(data, { authUser }) {
  const { companyId: providedCompanyId, ...jobData } = data;
  let companyId = providedCompanyId;

  if (authUser.role === Role.COMPANY) {
    const company = await prisma.company.findUnique({ where: { userId: authUser.id } });
    if (!company) {
      throw new ForbiddenError(
        'Aucune entreprise rattachée à votre compte — impossible de créer une offre.'
      );
    }
    companyId = company.id; // force : on ignore la valeur envoyée par le client
  } else if (authUser.role === Role.ADMIN) {
    if (!companyId) {
      throw new NotFoundError('companyId requis pour un admin.');
    }
    // Vérif que la company existe
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundError('Entreprise associée introuvable.');
  } else {
    throw new ForbiddenError('Seuls ADMIN et COMPANY peuvent créer une offre.');
  }

  return prisma.job.create({
    data: { ...jobData, companyId },
    include: { company: { select: PUBLIC_COMPANY_SELECT } },
  });
}

async function assertJobOwnership(jobId, authUser) {
  const job = await prisma.job.findUnique({ where: { id: jobId }, include: { company: true } });
  if (!job) throw new NotFoundError('Offre introuvable.');
  if (authUser.role === Role.ADMIN) return job;
  if (authUser.role === Role.COMPANY && job.company.userId === authUser.id) return job;
  throw new ForbiddenError('Vous ne pouvez pas modifier cette offre.');
}

async function updateJob(id, data, { authUser }) {
  await assertJobOwnership(id, authUser);
  return prisma.job.update({
    where: { id },
    data,
    include: { company: { select: PUBLIC_COMPANY_SELECT } },
  });
}

async function deleteJob(id, { authUser }) {
  await assertJobOwnership(id, authUser);
  return prisma.job.delete({ where: { id } });
}

// Candidature à une offre : crée une JobApplication. Peut être anonyme
// (pas d'authentification) ou liée au profil Candidate de l'auth user.
async function applyToJob(jobId, applicationData, { authUser } = {}) {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new NotFoundError('Offre introuvable.');
  if (job.status !== JobStatus.OPEN) {
    throw new ForbiddenError("Cette offre n'accepte plus de candidatures.");
  }

  // Si l'auth user est un CANDIDATE avec un profil, on lie.
  let candidateId = null;
  let cvUrl = null;
  if (authUser?.role === Role.CANDIDATE) {
    const candidate = await prisma.candidate.findUnique({ where: { userId: authUser.id } });
    if (candidate) {
      candidateId = candidate.id;
      cvUrl = candidate.cvUrl;
    }
  }

  return prisma.jobApplication.create({
    data: {
      jobId,
      candidateId,
      email: applicationData.email,
      firstName: applicationData.firstName,
      lastName: applicationData.lastName,
      phone: applicationData.phone ?? null,
      message: applicationData.message ?? null,
      cvUrl,
      status: 'PENDING',
    },
  });
}

module.exports = {
  listJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
  applyToJob,
  assertJobOwnership,
  PUBLIC_COMPANY_SELECT,
};
