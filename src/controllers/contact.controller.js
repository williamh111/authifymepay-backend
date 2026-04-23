// -----------------------------------------------------------------------------
// src/controllers/contact.controller.js
// Handler HTTP pour POST /api/contact
// -----------------------------------------------------------------------------

'use strict';

const contactService = require('../services/contact.service');

// POST /api/contact — public
async function create(req, res) {
  // Honeypot : si `website` est rempli, c'est un bot. On ne persiste pas,
  // on renvoie un 201 pour ne pas donner d'indice au bot.
  if (req.body.website && req.body.website.length > 0) {
    return res.status(201).json({
      success: true,
      message: 'Message reçu. Nous vous recontacterons rapidement.',
    });
  }

  const contact = await contactService.createContact({
    ...req.body,
    ip: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Message reçu. Nous vous recontacterons rapidement.',
    contactId: contact.id,
  });
}

// GET /api/contact — ADMIN, liste paginée avec filtres
async function list(req, res) {
  const result = await contactService.listContacts(req.query);
  res.status(200).json(result);
}

// GET /api/contact/:id — ADMIN, détail d'un contact
async function getOne(req, res) {
  const contact = await contactService.getContactById(req.params.id);
  res.status(200).json({ contact });
}

// PATCH /api/contact/:id — ADMIN, marque un contact comme traité/non traité
async function updateHandled(req, res) {
  const contact = await contactService.setHandled(req.params.id, req.body.handled);
  res.status(200).json({ contact });
}

module.exports = { create, list, getOne, updateHandled };
