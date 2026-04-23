// -----------------------------------------------------------------------------
// src/controllers/appointments.controller.js
// Handlers HTTP pour /api/appointments/*
// -----------------------------------------------------------------------------

'use strict';

const appointmentsService = require('../services/appointments.service');
const { generateICS } = require('../utils/ics');

// GET /api/appointments/available?date=YYYY-MM-DD&duration=20 — public
async function getAvailable(req, res) {
  const { date, duration } = req.query;
  const slots = await appointmentsService.getAvailableSlots(date, duration ? Number(duration) : 20);
  res.status(200).json({ date, durationMinutes: duration ? Number(duration) : 20, slots });
}

// POST /api/appointments — auth OU invité
async function create(req, res) {
  const appointment = await appointmentsService.createAppointment(req.body, {
    authUser: req.user, // peut être undefined (invité)
  });
  res.status(201).json({ appointment });
}

// GET /api/appointments — auth (ses RDV, ou tous pour ADMIN), paginé + filtres
async function list(req, res) {
  const result = await appointmentsService.listAppointments(
    { authUser: req.user },
    req.query
  );
  res.status(200).json(result);
}

// GET /api/appointments/:id
async function getOne(req, res) {
  const appointment = await appointmentsService.getAppointmentById(req.params.id, {
    authUser: req.user,
  });
  res.status(200).json({ appointment });
}

// PUT /api/appointments/:id
async function update(req, res) {
  const appointment = await appointmentsService.updateAppointment(req.params.id, req.body, {
    authUser: req.user,
  });
  res.status(200).json({ appointment });
}

// DELETE /api/appointments/:id — cancel (soft : status = CANCELLED)
async function cancel(req, res) {
  const appointment = await appointmentsService.cancelAppointment(req.params.id, {
    authUser: req.user,
  });
  res.status(200).json({ appointment });
}

// GET /api/appointments/:id/ics — télécharge l'invitation calendrier
async function getIcs(req, res) {
  const appointment = await appointmentsService.getAppointmentById(req.params.id, {
    authUser: req.user,
  });
  const ics = generateICS({
    uid: appointment.id,
    start: appointment.scheduledAt,
    durationMinutes: appointment.durationMinutes,
    summary: 'RDV AuthifyMe Pay',
    description: `Rendez-vous ${appointment.type.toLowerCase()} — durée ${appointment.durationMinutes} min.`,
    organizerEmail: 'contact@authifymepay.fr',
  });
  res
    .status(200)
    .set({
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="rdv-${appointment.id}.ics"`,
    })
    .send(ics);
}

module.exports = { getAvailable, create, list, getOne, update, cancel, getIcs };
