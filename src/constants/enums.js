// -----------------------------------------------------------------------------
// src/constants/enums.js
// Valeurs "enum" du modèle métier.
//
// SQLite ne supportant pas les enums natifs via Prisma (voir schema.prisma),
// on définit ici des constantes JavaScript qui servent de source de vérité
// unique pour :
//   - le seed (prisma/seed.js)
//   - les services métier
//   - la validation Zod des requêtes entrantes
//   - les helpers de mapping FR→EN (utils/mapping.js)
//
// Chaque objet est figé avec `Object.freeze` pour éviter toute modification
// accidentelle à l'exécution.
// -----------------------------------------------------------------------------

'use strict';

const Role = Object.freeze({
  ADMIN: 'ADMIN',
  CANDIDATE: 'CANDIDATE',
  COMPANY: 'COMPANY',
});

const RoleType = Object.freeze({
  PAIE: 'PAIE',
  RH: 'RH',
  SIRH: 'SIRH',
  OTHER: 'OTHER',
});

// Mode de travail (depuis le champ `mobilite` du front).
// ONSITE = Présentiel, HYBRID = Hybride, REMOTE = 100% remote, FLEX = Selon opportunité.
const WorkMode = Object.freeze({
  ONSITE: 'ONSITE',
  HYBRID: 'HYBRID',
  REMOTE: 'REMOTE',
  FLEX: 'FLEX',
});

const Availability = Object.freeze({
  IMMEDIATE: 'IMMEDIATE',
  ONE_MONTH: 'ONE_MONTH',
  TWO_MONTHS: 'TWO_MONTHS',
  THREE_MONTHS: 'THREE_MONTHS',
  ON_OPPORTUNITY: 'ON_OPPORTUNITY',
});

const JobStatus = Object.freeze({
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
  FILLED: 'FILLED',
});

const AppointmentType = Object.freeze({
  PHONE: 'PHONE',
  VIDEO: 'VIDEO',
  OFFICE: 'OFFICE',
});

const AppointmentStatus = Object.freeze({
  SCHEDULED: 'SCHEDULED',
  CONFIRMED: 'CONFIRMED',
  CANCELLED: 'CANCELLED',
  COMPLETED: 'COMPLETED',
  NO_SHOW: 'NO_SHOW',
});

const ApplicationStatus = Object.freeze({
  PENDING: 'PENDING',
  REVIEWED: 'REVIEWED',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
});

const ContactType = Object.freeze({
  GENERAL: 'GENERAL',
  NEWSLETTER: 'NEWSLETTER',
});

module.exports = {
  Role,
  RoleType,
  WorkMode,
  Availability,
  JobStatus,
  AppointmentType,
  AppointmentStatus,
  ApplicationStatus,
  ContactType,
};
