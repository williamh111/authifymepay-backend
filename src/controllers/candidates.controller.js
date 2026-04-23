// -----------------------------------------------------------------------------
// src/controllers/candidates.controller.js
// Handlers HTTP pour /api/candidates/*
//
// Les contrôles d'accès "admin OR owner" sont faits ici (on a besoin de
// req.user pour ça). La logique métier reste dans le service.
// -----------------------------------------------------------------------------

'use strict';

const candidatesService = require('../services/candidates.service');
const { Role } = require('../constants/enums');
const { ForbiddenError, NotFoundError } = require('../utils/errors');

// Vérifie que l'utilisateur courant peut accéder / modifier ce Candidate.
async function assertCandidateAccess(req, candidate) {
  const user = req.user;
  if (user.role === Role.ADMIN) return;
  if (candidate.userId && candidate.userId === user.id) return;
  throw new ForbiddenError('Accès refusé à ce profil.');
}

// POST /api/candidates — public (candidature spontanée) OU authentifié
async function create(req, res) {
  const authUserId = req.user?.id;
  const candidate = await candidatesService.createCandidate(req.body, { authUserId });
  res.status(201).json({ candidate });
}

// GET /api/candidates — ADMIN only
async function list(req, res) {
  const result = await candidatesService.listCandidates(req.query);
  res.status(200).json(result);
}

// GET /api/candidates/me — CANDIDATE connecté
async function me(req, res) {
  const candidate = await candidatesService.getCandidateByUserId(req.user.id);
  if (!candidate) throw new NotFoundError('Aucun profil candidat rattaché à votre compte.');
  res.status(200).json({ candidate });
}

// GET /api/candidates/:id — ADMIN ou le candidat lui-même
async function getOne(req, res) {
  const candidate = await candidatesService.getCandidateById(req.params.id);
  await assertCandidateAccess(req, candidate);
  res.status(200).json({ candidate });
}

// PUT /api/candidates/:id
async function update(req, res) {
  const candidate = await candidatesService.getCandidateById(req.params.id);
  await assertCandidateAccess(req, candidate);
  const updated = await candidatesService.updateCandidate(req.params.id, req.body);
  res.status(200).json({ candidate: updated });
}

// DELETE /api/candidates/:id — droit à l'oubli RGPD
async function remove(req, res) {
  const candidate = await candidatesService.getCandidateById(req.params.id);
  await assertCandidateAccess(req, candidate);
  await candidatesService.deleteCandidate(req.params.id);
  res.status(204).end();
}

// POST /api/candidates/:id/cv — upload CV (PDF, max 5 Mo)
async function uploadCv(req, res) {
  const candidate = await candidatesService.getCandidateById(req.params.id);
  await assertCandidateAccess(req, candidate);
  const updated = await candidatesService.setCandidateCv(req.params.id, req.file.publicUrl);
  res.status(200).json({ candidate: updated, cvUrl: updated.cvUrl });
}

module.exports = { create, list, me, getOne, update, remove, uploadCv };
