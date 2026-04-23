// -----------------------------------------------------------------------------
// src/controllers/jobs.controller.js
// Handlers HTTP pour /api/jobs/*
// -----------------------------------------------------------------------------

'use strict';

const jobsService = require('../services/jobs.service');

// GET /api/jobs — public
async function list(req, res) {
  const result = await jobsService.listJobs(req.query);
  res.status(200).json(result);
}

// GET /api/jobs/:id — public
async function getOne(req, res) {
  const job = await jobsService.getJobById(req.params.id);
  res.status(200).json({ job });
}

// POST /api/jobs — ADMIN ou COMPANY
async function create(req, res) {
  const job = await jobsService.createJob(req.body, { authUser: req.user });
  res.status(201).json({ job });
}

// PUT /api/jobs/:id
async function update(req, res) {
  const job = await jobsService.updateJob(req.params.id, req.body, {
    authUser: req.user,
  });
  res.status(200).json({ job });
}

// DELETE /api/jobs/:id
async function remove(req, res) {
  await jobsService.deleteJob(req.params.id, { authUser: req.user });
  res.status(204).end();
}

// POST /api/jobs/:id/apply — public (ou auth CANDIDATE)
async function apply(req, res) {
  const application = await jobsService.applyToJob(req.params.id, req.body, {
    authUser: req.user,
  });
  res.status(201).json({ application });
}

module.exports = { list, getOne, create, update, remove, apply };
