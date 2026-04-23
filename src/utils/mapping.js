// -----------------------------------------------------------------------------
// src/utils/mapping.js
// Helpers de conversion entre les libellés français utilisés par le front
// legacy (dans /references) et les valeurs normalisées utilisées côté DB.
//
// Utilisés exclusivement par les shims `/send-*.php` (routes legacy). Les
// endpoints REST `/api/*` attendent directement les valeurs normalisées.
// -----------------------------------------------------------------------------

'use strict';

const {
  RoleType,
  WorkMode,
  Availability,
  ContactType,
  AppointmentType,
} = require('../constants/enums');

// --- Domaine (candidature) → RoleType -------------------------------------
const DOMAINE_TO_ROLETYPE = Object.freeze({
  'Paie & ADP': RoleType.PAIE,
  'RH généraliste': RoleType.RH,
  SIRH: RoleType.SIRH,
  'Droit social': RoleType.OTHER,
  Autre: RoleType.OTHER,
});

function mapDomaineToRoleType(label) {
  if (!label) return null;
  return DOMAINE_TO_ROLETYPE[label.trim()] ?? null;
}

// --- Mobilité (candidature) → WorkMode ------------------------------------
const MOBILITE_TO_WORKMODE = Object.freeze({
  Présentiel: WorkMode.ONSITE,
  Hybride: WorkMode.HYBRID,
  '100% remote': WorkMode.REMOTE,
  'Selon opportunité': WorkMode.FLEX,
});

function mapMobiliteToWorkMode(label) {
  if (!label) return null;
  return MOBILITE_TO_WORKMODE[label.trim()] ?? null;
}

// --- Disponibilité (candidature) → Availability ---------------------------
const DISPO_TO_AVAILABILITY = Object.freeze({
  Immédiate: Availability.IMMEDIATE,
  'Préavis 1 mois': Availability.ONE_MONTH,
  'Préavis 2 mois': Availability.TWO_MONTHS,
  'Préavis 3 mois': Availability.THREE_MONTHS,
  'Selon opportunité': Availability.ON_OPPORTUNITY,
});

function mapDispoToAvailability(label) {
  if (!label) return null;
  return DISPO_TO_AVAILABILITY[label.trim()] ?? null;
}

// --- Expérience (candidature) → années (int) ------------------------------
// On prend le milieu de la tranche, c'est la valeur la moins fausse.
const EXPERIENCE_TO_YEARS = Object.freeze({
  '< 2 ans': 1,
  '2-5 ans': 3,
  '5-10 ans': 7,
  '10-15 ans': 12,
  '15+ ans': 16,
});

function mapExperienceToYears(label) {
  if (!label) return 0;
  return EXPERIENCE_TO_YEARS[label.trim()] ?? 0;
}

// --- Salaire texte brut → { min, max } en euros annuels -------------------
// Entrées acceptées : "55-70 k€", "55k-70k", "55 000 - 70 000", "70k€"
// Retourne { min, max } en EUR annuels. Champs null si non parsable.
function parseSalaryRange(raw) {
  if (!raw || typeof raw !== 'string') return { min: null, max: null };
  const cleaned = raw
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/€/g, '')
    .replace(/eur/g, '')
    .replace(/annuel/g, '')
    .replace(/brut/g, '');

  // Capture une ou deux valeurs numériques, éventuellement suffixées "k"
  const matches = [...cleaned.matchAll(/(\d+)(k)?/g)];
  if (matches.length === 0) return { min: null, max: null };

  const toEuros = (m) => {
    const n = parseInt(m[1], 10);
    return m[2] === 'k' || n < 1000 ? n * 1000 : n;
  };

  if (matches.length === 1) {
    const v = toEuros(matches[0]);
    return { min: v, max: v };
  }
  // Prend le premier et le dernier (gère "55-70" comme "55k-70k" si l'un a un k)
  const a = toEuros(matches[0]);
  const b = toEuros(matches[matches.length - 1]);
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

// --- Sujet contact (heuristique newsletter) -------------------------------
function detectContactType(subject) {
  if (!subject) return ContactType.GENERAL;
  return /newsletter/i.test(subject) ? ContactType.NEWSLETTER : ContactType.GENERAL;
}

// --- Type de RDV (widget booking) → AppointmentType -----------------------
// Le widget front envoie "phone" | "visio" dans le champ `mode`.
// Le champ `type` du widget ("entreprise"/"transition"/"sirh"/"candidat"/"autre")
// est un type BUSINESS (qui appelle qui), pas le canal. On mappe le `mode`.
function mapBookingModeToAppointmentType(mode) {
  const m = (mode || '').toLowerCase();
  if (m === 'visio' || m === 'video') return AppointmentType.VIDEO;
  if (m === 'office' || m === 'bureau') return AppointmentType.OFFICE;
  return AppointmentType.PHONE; // défaut sûr
}

module.exports = {
  mapDomaineToRoleType,
  mapMobiliteToWorkMode,
  mapDispoToAvailability,
  mapExperienceToYears,
  parseSalaryRange,
  detectContactType,
  mapBookingModeToAppointmentType,
  // Exportés pour tests éventuels
  DOMAINE_TO_ROLETYPE,
  MOBILITE_TO_WORKMODE,
  DISPO_TO_AVAILABILITY,
  EXPERIENCE_TO_YEARS,
};
