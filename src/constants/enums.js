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

// Statut de publication site (orthogonal à JobStatus côté recrutement).
// Une offre est visible publiquement si publicationStatus=PUBLISHED ET status=OPEN.
const PublicationStatus = Object.freeze({
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
});

// Catégories d'articles (pile celles affichées sur info.html).
const ArticleCategory = Object.freeze({
  PAIE: 'Paie',
  RH: 'RH',
  SIRH: 'SIRH',
});

// Mapping interne RoleType (MAJUSCULE en DB) → libellé FR / data-category.
// Utilisé par le service de génération statique uniquement.
const ROLE_TYPE_TO_LABEL = Object.freeze({
  PAIE: 'Paie & ADP',
  RH: 'RH',
  SIRH: 'SIRH',
  OTHER: 'Autre',
});

const ROLE_TYPE_TO_CATEGORY_SLUG = Object.freeze({
  PAIE: 'paie',
  RH: 'rh',
  SIRH: 'sirh',
  OTHER: 'autre',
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
  PublicationStatus,
  AppointmentType,
  AppointmentStatus,
  ApplicationStatus,
  ContactType,
  ArticleCategory,
  ROLE_TYPE_TO_LABEL,
  ROLE_TYPE_TO_CATEGORY_SLUG,
};
