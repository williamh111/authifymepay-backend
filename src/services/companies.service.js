// -----------------------------------------------------------------------------
// src/services/companies.service.js
// Logique métier des entreprises clientes.
// -----------------------------------------------------------------------------

'use strict';

const prisma = require('../database/client');
const { NotFoundError } = require('../utils/errors');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

async function createCompany(data) {
  return prisma.company.create({ data });
}

async function listCompanies(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};
  if (query.sector) where.sector = { contains: query.sector };

  const [data, total] = await Promise.all([
    prisma.company.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.company.count({ where }),
  ]);

  return { data, pagination: buildPaginationMeta(page, limit, total) };
}

async function getCompanyById(id) {
  const company = await prisma.company.findUnique({ where: { id } });
  if (!company) throw new NotFoundError('Entreprise introuvable.');
  return company;
}

async function getCompanyByUserId(userId) {
  return prisma.company.findUnique({ where: { userId } });
}

async function updateCompany(id, data) {
  await getCompanyById(id);
  return prisma.company.update({ where: { id }, data });
}

async function deleteCompany(id) {
  await getCompanyById(id);
  return prisma.company.delete({ where: { id } });
}

module.exports = {
  createCompany,
  listCompanies,
  getCompanyById,
  getCompanyByUserId,
  updateCompany,
  deleteCompany,
};
