// -----------------------------------------------------------------------------
// src/services/contact.service.js
// Logique métier du formulaire de contact.
//
// Note : l'envoi d'email réel est volontairement hors scope à cette étape.
// On persiste la demande en DB et on log sur la console. Le futur worker
// email (Nodemailer / Resend) ira lire la table Contact.
// -----------------------------------------------------------------------------

'use strict';

const prisma = require('../database/client');
const { detectContactType } = require('../utils/mapping');
const { NotFoundError } = require('../utils/errors');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

async function createContact({ firstName, lastName, email, subject, message, ip, type }) {
  const resolvedType = type || detectContactType(subject);
  const contact = await prisma.contact.create({
    data: {
      firstName: firstName ?? null,
      lastName: lastName ?? null,
      email,
      subject: subject ?? null,
      message,
      type: resolvedType,
      ip: ip ?? null,
    },
  });

  // Log minimaliste — ne jamais logger de données sensibles au-delà du meta.
  console.log(
    `[CONTACT] Nouveau message type=${resolvedType} de=${email} subject="${subject ?? ''}" id=${contact.id}`
  );
  return contact;
}

// --- Admin ---------------------------------------------------------------

async function listContacts(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};
  if (typeof query.handled === 'boolean') where.handled = query.handled;
  if (query.type) where.type = query.type;

  const [data, total] = await Promise.all([
    prisma.contact.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.contact.count({ where }),
  ]);

  return { data, pagination: buildPaginationMeta(page, limit, total) };
}

async function getContactById(id) {
  const contact = await prisma.contact.findUnique({ where: { id } });
  if (!contact) throw new NotFoundError('Contact introuvable.');
  return contact;
}

async function setHandled(id, handled) {
  await getContactById(id); // 404 si inexistant
  return prisma.contact.update({
    where: { id },
    data: { handled },
  });
}

module.exports = {
  createContact,
  listContacts,
  getContactById,
  setHandled,
};
