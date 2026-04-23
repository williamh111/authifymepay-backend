// -----------------------------------------------------------------------------
// src/controllers/companies.controller.js
// Handlers HTTP pour /api/companies/*
// -----------------------------------------------------------------------------

'use strict';

const companiesService = require('../services/companies.service');
const { Role } = require('../constants/enums');
const { ForbiddenError } = require('../utils/errors');

async function assertCompanyAccess(req, company) {
  const user = req.user;
  if (user.role === Role.ADMIN) return;
  if (company.userId && company.userId === user.id) return;
  throw new ForbiddenError('Accès refusé à cette entreprise.');
}

async function create(req, res) {
  const company = await companiesService.createCompany(req.body);
  res.status(201).json({ company });
}

async function list(req, res) {
  const result = await companiesService.listCompanies(req.query);
  res.status(200).json(result);
}

async function getOne(req, res) {
  const company = await companiesService.getCompanyById(req.params.id);
  await assertCompanyAccess(req, company);
  res.status(200).json({ company });
}

async function update(req, res) {
  const company = await companiesService.getCompanyById(req.params.id);
  await assertCompanyAccess(req, company);
  const updated = await companiesService.updateCompany(req.params.id, req.body);
  res.status(200).json({ company: updated });
}

async function remove(req, res) {
  await companiesService.deleteCompany(req.params.id);
  res.status(204).end();
}

module.exports = { create, list, getOne, update, remove };
