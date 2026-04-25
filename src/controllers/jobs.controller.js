// -----------------------------------------------------------------------------
// src/controllers/jobs.controller.js
// Handlers HTTP pour /api/jobs/* (public) et /api/admin/jobs/* (admin).
// -----------------------------------------------------------------------------

'use strict';

const jobsService = require('../services/jobs.service');
const staticGenerator = require('../services/staticGenerator.service');

// --- Public --------------------------------------------------------------

async function listPublic(req, res) {
  const result = await jobsService.listPublishedJobs(req.query);
  res.status(200).json(result);
}

async function getPublicBySlug(req, res) {
  const job = await jobsService.getPublishedJobBySlug(req.params.slug);
  res.status(200).json({ job });
}

// --- Admin ---------------------------------------------------------------

async function listAdmin(req, res) {
  const result = await jobsService.listAllJobs(req.query);
  res.status(200).json(result);
}

async function getOneAdmin(req, res) {
  const job = await jobsService.getJobById(req.params.id);
  res.status(200).json({ job });
}

async function createAdmin(req, res) {
  const job = await jobsService.createJob(req.body, { authUser: req.user });
  if (job.publicationStatus === 'PUBLISHED') {
    await staticGenerator.regenerateOffresPage().catch((e) =>
      console.error('[JOBS] regen after create failed', e)
    );
  }
  res.status(201).json({ job });
}

async function updateAdmin(req, res) {
  const job = await jobsService.updateJob(req.params.id, req.body, {
    authUser: req.user,
  });
  if (job.publicationStatus === 'PUBLISHED') {
    await staticGenerator.regenerateOffresPage().catch((e) =>
      console.error('[JOBS] regen after update failed', e)
    );
  }
  res.status(200).json({ job });
}

async function removeAdmin(req, res) {
  await jobsService.deleteJob(req.params.id, { authUser: req.user });
  await staticGenerator.regenerateOffresPage().catch((e) =>
    console.error('[JOBS] regen after delete failed', e)
  );
  res.status(204).end();
}

async function publishAdmin(req, res) {
  const job = await jobsService.setJobPublication(req.params.id, true, {
    authUser: req.user,
  });
  await staticGenerator.regenerateOffresPage().catch((e) =>
    console.error('[JOBS] regen after publish failed', e)
  );
  res.status(200).json({ job });
}

async function unpublishAdmin(req, res) {
  const job = await jobsService.setJobPublication(req.params.id, false, {
    authUser: req.user,
  });
  await staticGenerator.regenerateOffresPage().catch((e) =>
    console.error('[JOBS] regen after unpublish failed', e)
  );
  res.status(200).json({ job });
}

// --- Candidature --------------------------------------------------------

async function apply(req, res) {
  const application = await jobsService.applyToJob(req.params.id, req.body, {
    authUser: req.user,
  });
  res.status(201).json({ application });
}

module.exports = {
  // Public
  listPublic,
  getPublicBySlug,
  // Admin
  listAdmin,
  getOneAdmin,
  createAdmin,
  updateAdmin,
  removeAdmin,
  publishAdmin,
  unpublishAdmin,
  // Candidature publique
  apply,
};
