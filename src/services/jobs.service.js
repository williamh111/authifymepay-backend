// -----------------------------------------------------------------------------
// src/services/jobs.service.js
// Logique métier des offres d'emploi et des candidatures aux offres.
//
// Deux dimensions orthogonales sur Job :
//   - status            : OPEN | CLOSED | FILLED  (recrutement)
//   - publicationStatus : DRAFT | PUBLISHED        (visibilité site)
//
// Public : liste/détail uniquement les offres publicationStatus=PUBLISHED
//          (et status=OPEN par défaut, surchargeable via query).
// Admin  : tout, avec filtres optionnels.
// -----------------------------------------------------------------------------

'use strict';

const prisma = require('../database/client');
const { NotFoundError, ForbiddenError } = require('../utils/errors');
const { JobStatus, PublicationStatus, Role } = require('../constants/enums');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { generateUniqueSlug } = require('../utils/slug');

// Sélection "safe" de Company à embarquer dans un Job public.
const PUBLIC_COMPANY_SELECT = {
  id: true,
  companyName: true,
  sector: true,
};

// --- Public --------------------------------------------------------------

async function listPublishedJobs(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const { roleType, location, remoteAllowed } = query;

  const where = {
    publicationStatus: PublicationStatus.PUBLISHED,
    status: query.status || JobStatus.OPEN,
  };
  if (roleType) where.roleType = roleType;
  if (location) where.location = { contains: location };
  if (typeof remoteAllowed === 'boolean') where.remoteAllowed = remoteAllowed;

  const [data, total] = await Promise.all([
    prisma.job.findMany({
      where,
      skip,
      take: limit,
      orderBy: { publishedAt: 'desc' },
      include: { company: { select: PUBLIC_COMPANY_SELECT } },
    }),
    prisma.job.count({ where }),
  ]);

  return { data, pagination: buildPaginationMeta(page, limit, total) };
}

async function getPublishedJobBySlug(slug) {
  const job = await prisma.job.findUnique({
    where: { slug },
    include: { company: { select: PUBLIC_COMPANY_SELECT } },
  });
  if (!job || job.publicationStatus !== PublicationStatus.PUBLISHED) {
    throw new NotFoundError('Offre introuvable.');
  }
  return job;
}

// --- Admin ---------------------------------------------------------------

async function listAllJobs(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};
  if (query.roleType) where.roleType = query.roleType;
  if (query.location) where.location = { contains: query.location };
  if (typeof query.remoteAllowed === 'boolean') where.remoteAllowed = query.remoteAllowed;
  if (query.status) where.status = query.status;
  if (query.publicationStatus) where.publicationStatus = query.publicationStatus;

  const [data, total] = await Promise.all([
    prisma.job.findMany({
      where,
      skip,
      take: limit,
      orderBy: { updatedAt: 'desc' },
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

async function createJob(data, { authUser }) {
  const { companyId: providedCompanyId, ...jobData } = data;
  let companyId = providedCompanyId ?? null;

  if (authUser?.role === Role.COMPANY) {
    const company = await prisma.company.findUnique({ where: { userId: authUser.id } });
    if (!company) {
      throw new ForbiddenError(
        'Aucune entreprise rattachée à votre compte — impossible de créer une offre.'
      );
    }
    companyId = company.id; // force la propriété
  } else if (companyId) {
    // ADMIN avec companyId fourni → vérification existence.
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundError('Entreprise associée introuvable.');
  }

  const slug = await generateUniqueSlug(prisma, 'job', jobData.title);
  const status = jobData.status || JobStatus.OPEN;
  const publicationStatus = jobData.publicationStatus || PublicationStatus.DRAFT;

  return prisma.job.create({
    data: {
      ...jobData,
      slug,
      status,
      publicationStatus,
      publishedAt: publicationStatus === PublicationStatus.PUBLISHED ? new Date() : null,
      companyId,
    },
    include: { company: { select: PUBLIC_COMPANY_SELECT } },
  });
}

async function assertJobOwnership(jobId, authUser) {
  const job = await prisma.job.findUnique({ where: { id: jobId }, include: { company: true } });
  if (!job) throw new NotFoundError('Offre introuvable.');
  if (authUser.role === Role.ADMIN) return job;
  if (authUser.role === Role.COMPANY && job.company?.userId === authUser.id) return job;
  throw new ForbiddenError('Vous ne pouvez pas modifier cette offre.');
}

async function updateJob(id, data, { authUser }) {
  const existing = await assertJobOwnership(id, authUser);
  const update = { ...data };

  if (data.title && data.title !== existing.title) {
    update.slug = await generateUniqueSlug(prisma, 'job', data.title, id);
  }

  // Transition DRAFT → PUBLISHED : initialiser publishedAt.
  if (
    data.publicationStatus === PublicationStatus.PUBLISHED &&
    existing.publicationStatus !== PublicationStatus.PUBLISHED
  ) {
    update.publishedAt = new Date();
  }

  return prisma.job.update({
    where: { id },
    data: update,
    include: { company: { select: PUBLIC_COMPANY_SELECT } },
  });
}

async function deleteJob(id, { authUser }) {
  await assertJobOwnership(id, authUser);
  return prisma.job.delete({ where: { id } });
}

async function setJobPublication(id, publish, { authUser }) {
  const existing = await assertJobOwnership(id, authUser);
  return prisma.job.update({
    where: { id },
    data: {
      publicationStatus: publish ? PublicationStatus.PUBLISHED : PublicationStatus.DRAFT,
      publishedAt: publish ? existing.publishedAt ?? new Date() : null,
    },
    include: { company: { select: PUBLIC_COMPANY_SELECT } },
  });
}

// --- Candidature --------------------------------------------------------

async function applyToJob(jobId, applicationData, { authUser } = {}) {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new NotFoundError('Offre introuvable.');
  if (job.status !== JobStatus.OPEN) {
    throw new ForbiddenError("Cette offre n'accepte plus de candidatures.");
  }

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
  // Public
  listPublishedJobs,
  getPublishedJobBySlug,
  // Admin
  listAllJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
  setJobPublication,
  assertJobOwnership,
  // Candidature
  applyToJob,
  // Helpers
  PUBLIC_COMPANY_SELECT,
};
