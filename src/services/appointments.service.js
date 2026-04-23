// -----------------------------------------------------------------------------
// src/services/appointments.service.js
// Logique métier des rendez-vous.
//
// Règles de créneaux (volontairement simples pour cette étape) :
//   - Jours ouvrés lundi → vendredi
//   - Horaires 9h00-18h00 (local Paris, mais on calcule en UTC ici)
//   - Grille de 30 min ; durée de RDV configurable (défaut 20 min)
//   - 5 jours fériés FR codés en dur (MVP — à externaliser plus tard)
//   - Conflits : un nouveau RDV ne peut pas chevaucher un existant
//     (hors ceux annulés)
// -----------------------------------------------------------------------------

'use strict';

const prisma = require('../database/client');
const { NotFoundError, ConflictError, ForbiddenError } = require('../utils/errors');
const { Role, AppointmentStatus, AppointmentType } = require('../constants/enums');

// Jours fériés FR 2026 (MVP). Étendre / externaliser plus tard.
const HOLIDAYS_YMD = new Set([
  '2026-01-01', // Jour de l'an
  '2026-04-06', // Lundi de Pâques
  '2026-05-01', // Fête du travail
  '2026-05-08', // Victoire 1945
  '2026-07-14', // Fête nationale
  '2026-08-15', // Assomption
  '2026-11-01', // Toussaint
  '2026-11-11', // Armistice
  '2026-12-25', // Noël
]);

function toYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Construit une Date à partir de "YYYY-MM-DD" à minuit en local.
function parseYmd(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

function isWeekend(date) {
  const day = date.getDay(); // 0=Sunday, 6=Saturday
  return day === 0 || day === 6;
}

function isHoliday(date) {
  return HOLIDAYS_YMD.has(toYmd(date));
}

// Retourne la liste des créneaux candidats (Date objects) pour une journée,
// par pas de 30 min entre 9h et 18h-duration.
function generateSlots(day, durationMinutes, stepMinutes = 30) {
  const slots = [];
  const startHour = 9;
  const endHour = 18;
  // Dernier créneau qui peut tenir avant endHour.
  const maxEndMs = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    endHour,
    0,
    0
  ).getTime();

  for (let h = startHour; h < endHour; h += 0) {
    // Parcours par stepMinutes : cas général itératif plus simple ci-dessous
    break;
  }
  // Itération linéaire (plus lisible).
  let cursor = new Date(day.getFullYear(), day.getMonth(), day.getDate(), startHour, 0, 0);
  while (cursor.getTime() + durationMinutes * 60_000 <= maxEndMs) {
    slots.push(new Date(cursor));
    cursor = new Date(cursor.getTime() + stepMinutes * 60_000);
  }
  return slots;
}

// Vérifie si un créneau [start, start+dur) chevauche un RDV existant.
function overlaps(startA, durA, existingB) {
  const endA = new Date(startA.getTime() + durA * 60_000);
  const startB = new Date(existingB.scheduledAt);
  const endB = new Date(startB.getTime() + (existingB.durationMinutes || 20) * 60_000);
  return startA < endB && startB < endA;
}

// --- API service ----------------------------------------------------------

async function getAvailableSlots(dateStr, durationMinutes = 20) {
  const day = parseYmd(dateStr);
  if (isWeekend(day) || isHoliday(day)) return [];

  // Tous les RDV du jour (exclure CANCELLED).
  const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0);
  const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59);

  const busy = await prisma.appointment.findMany({
    where: {
      scheduledAt: { gte: dayStart, lte: dayEnd },
      status: { not: AppointmentStatus.CANCELLED },
    },
    select: { scheduledAt: true, durationMinutes: true },
  });

  const slots = generateSlots(day, durationMinutes);
  return slots
    .filter((slot) => !busy.some((b) => overlaps(slot, durationMinutes, b)))
    .map((d) => d.toISOString());
}

// Détecte une collision avant création.
async function hasConflict(scheduledAt, durationMinutes) {
  const start = new Date(scheduledAt);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  // Fenêtre large : on récupère tous les RDV dans [start-4h, start+4h] puis
  // on filtre en JS. SQLite/Prisma n'a pas d'intervalle natif.
  const wideStart = new Date(start.getTime() - 4 * 60 * 60_000);
  const wideEnd = new Date(end.getTime() + 4 * 60 * 60_000);
  const nearby = await prisma.appointment.findMany({
    where: {
      scheduledAt: { gte: wideStart, lte: wideEnd },
      status: { not: AppointmentStatus.CANCELLED },
    },
    select: { scheduledAt: true, durationMinutes: true },
  });
  return nearby.some((b) => overlaps(start, durationMinutes, b));
}

// Création d'un RDV. Deux cas :
//   - Auth user présent → rattachement à son User
//   - Invité → upsert User CANDIDATE sans passwordHash (à partir de l'email)
async function createAppointment(data, { authUser } = {}) {
  const {
    type,
    scheduledAt,
    durationMinutes = 20,
    notes,
    email,
    firstName,
    lastName,
    phone: _phone, // pas stocké sur Appointment, mais peut enrichir le User futur Candidate
    consentRgpd,
  } = data;

  let userId = authUser?.id;

  if (!userId) {
    // Invité : email + consentRgpd obligatoires.
    if (!email) throw new ConflictError('Email requis pour une réservation invité.');
    if (!consentRgpd) throw new ConflictError('Consentement RGPD requis.');
    if (!firstName || !lastName) {
      throw new ConflictError('Prénom et nom requis pour une réservation invité.');
    }
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, role: Role.CANDIDATE },
    });
    userId = user.id;
  }

  // Conflit : créneau déjà pris ?
  if (await hasConflict(scheduledAt, durationMinutes)) {
    throw new ConflictError("Ce créneau n'est plus disponible.");
  }

  return prisma.appointment.create({
    data: {
      userId,
      type: type || AppointmentType.PHONE,
      scheduledAt: new Date(scheduledAt),
      durationMinutes,
      status: AppointmentStatus.SCHEDULED,
      notes: notes ?? null,
    },
  });
}

// Liste paginée des RDV, avec filtres optionnels (from/to/status).
// - ADMIN : voit tous les RDV
// - Autre rôle : voit uniquement les siens (filtré par userId)
// Embarque le candidate du user pour afficher le nom dans le dashboard admin.
async function listAppointments({ authUser }, query = {}) {
  const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
  const { page, limit, skip } = parsePagination(query);

  const where = authUser.role === Role.ADMIN ? {} : { userId: authUser.id };

  if (query.from || query.to) {
    where.scheduledAt = {};
    if (query.from) where.scheduledAt.gte = parseYmd(query.from);
    if (query.to) {
      const toDate = parseYmd(query.to);
      toDate.setHours(23, 59, 59, 999);
      where.scheduledAt.lte = toDate;
    }
  }
  if (query.status) where.status = query.status;

  const [data, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { scheduledAt: 'asc' },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            candidate: { select: { firstName: true, lastName: true, phone: true } },
          },
        },
      },
    }),
    prisma.appointment.count({ where }),
  ]);

  return { data, pagination: buildPaginationMeta(page, limit, total) };
}

async function getAppointmentById(id, { authUser }) {
  const appt = await prisma.appointment.findUnique({ where: { id } });
  if (!appt) throw new NotFoundError('Rendez-vous introuvable.');
  if (authUser.role !== Role.ADMIN && appt.userId !== authUser.id) {
    throw new ForbiddenError('Accès refusé à ce rendez-vous.');
  }
  return appt;
}

async function updateAppointment(id, data, { authUser }) {
  await getAppointmentById(id, { authUser });
  const updateData = { ...data };
  if (updateData.scheduledAt) updateData.scheduledAt = new Date(updateData.scheduledAt);
  return prisma.appointment.update({ where: { id }, data: updateData });
}

async function cancelAppointment(id, { authUser }) {
  await getAppointmentById(id, { authUser });
  return prisma.appointment.update({
    where: { id },
    data: { status: AppointmentStatus.CANCELLED },
  });
}

// Pour le compteur social proof du widget front (?action=count).
async function countLast30Days() {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60_000);
  return prisma.appointment.count({
    where: { createdAt: { gte: since }, status: { not: AppointmentStatus.CANCELLED } },
  });
}

// Retourne la liste des RDV occupés sur une plage (utilisé par ?action=busy).
async function listBusySlots(fromYmd, toYmd) {
  const from = parseYmd(fromYmd);
  const to = parseYmd(toYmd);
  to.setHours(23, 59, 59);
  const busy = await prisma.appointment.findMany({
    where: {
      scheduledAt: { gte: from, lte: to },
      status: { not: AppointmentStatus.CANCELLED },
    },
    select: { scheduledAt: true, durationMinutes: true },
  });
  return busy.map((b) => ({
    start: b.scheduledAt.toISOString(),
    durationMinutes: b.durationMinutes,
  }));
}

module.exports = {
  getAvailableSlots,
  hasConflict,
  createAppointment,
  listAppointments,
  getAppointmentById,
  updateAppointment,
  cancelAppointment,
  countLast30Days,
  listBusySlots,
};
