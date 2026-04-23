// -----------------------------------------------------------------------------
// src/services/stats.service.js
// Agrégations pour le dashboard admin.
//
// Toutes les requêtes sont des `count` Prisma avec des `where` ciblés,
// exécutées en parallèle. Aucun stockage intermédiaire — la source de
// vérité reste les tables métier.
// -----------------------------------------------------------------------------

'use strict';

const prisma = require('../database/client');
const { AppointmentStatus } = require('../constants/enums');

// Début de la semaine courante (lundi 00:00:00 heure locale du serveur).
// ISO week : 1=Monday, 7=Sunday.
function startOfWeek(d = new Date()) {
  const day = new Date(d);
  const dayOfWeek = day.getDay(); // 0=dimanche, 1=lundi...
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  day.setDate(day.getDate() + diff);
  day.setHours(0, 0, 0, 0);
  return day;
}

function endOfWeek(d = new Date()) {
  const s = startOfWeek(d);
  const e = new Date(s);
  e.setDate(s.getDate() + 7);
  return e;
}

function startOfMonth(d = new Date()) {
  const day = new Date(d);
  day.setDate(1);
  day.setHours(0, 0, 0, 0);
  return day;
}

// Renvoie les 4 compteurs nécessaires au header du dashboard.
async function getDashboardStats() {
  const weekStart = startOfWeek();
  const weekEnd = endOfWeek();
  const monthStart = startOfMonth();

  const [
    appointmentsThisWeek,
    candidaturesThisMonth,
    contactsUnhandled,
    totalCandidates,
  ] = await Promise.all([
    prisma.appointment.count({
      where: {
        scheduledAt: { gte: weekStart, lt: weekEnd },
        status: { not: AppointmentStatus.CANCELLED },
      },
    }),
    prisma.candidate.count({
      where: { createdAt: { gte: monthStart } },
    }),
    prisma.contact.count({
      where: { handled: false },
    }),
    prisma.candidate.count(),
  ]);

  return {
    appointmentsThisWeek,
    candidaturesThisMonth,
    contactsUnhandled,
    totalCandidates,
    // Période couverte, utile pour afficher "Semaine du X au Y" côté UI.
    weekStart: weekStart.toISOString(),
    weekEnd: weekEnd.toISOString(),
    monthStart: monthStart.toISOString(),
  };
}

module.exports = { getDashboardStats };
