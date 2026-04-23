// -----------------------------------------------------------------------------
// src/lib/labels.js
// Dictionnaires de traduction des enums backend vers des libellés FR
// lisibles par Richard dans l'interface admin.
//
// Source de vérité : src/constants/enums.js du backend.
// -----------------------------------------------------------------------------

export const ROLE_TYPE_LABELS = {
  PAIE: 'Paie & ADP',
  RH: 'RH généraliste',
  SIRH: 'SIRH',
  OTHER: 'Autre',
};

export const WORK_MODE_LABELS = {
  ONSITE: 'Présentiel',
  HYBRID: 'Hybride',
  REMOTE: '100% remote',
  FLEX: 'Selon opportunité',
};

export const AVAILABILITY_LABELS = {
  IMMEDIATE: 'Immédiate',
  ONE_MONTH: 'Préavis 1 mois',
  TWO_MONTHS: 'Préavis 2 mois',
  THREE_MONTHS: 'Préavis 3 mois',
  ON_OPPORTUNITY: 'Selon opportunité',
};

export const APPOINTMENT_STATUS_LABELS = {
  SCHEDULED: 'Planifié',
  CONFIRMED: 'Confirmé',
  CANCELLED: 'Annulé',
  COMPLETED: 'Terminé',
  NO_SHOW: 'Absent',
};

export const APPOINTMENT_TYPE_LABELS = {
  PHONE: 'Téléphone',
  VIDEO: 'Visio',
  OFFICE: 'Bureau',
};

export const CONTACT_TYPE_LABELS = {
  GENERAL: 'Général',
  NEWSLETTER: 'Newsletter',
};

// Mappings classe CSS (Tailwind) par status — pour les badges colorés.
export const APPOINTMENT_STATUS_VARIANT = {
  SCHEDULED: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
  CONFIRMED: 'bg-green-100 text-green-800 hover:bg-green-100',
  CANCELLED: 'bg-gray-200 text-gray-700 hover:bg-gray-200',
  COMPLETED: 'bg-slate-900 text-white hover:bg-slate-900',
  NO_SHOW: 'bg-orange-100 text-orange-800 hover:bg-orange-100',
};

export const ROLE_TYPE_VARIANT = {
  PAIE: 'bg-brand-gold/20 text-amber-900 hover:bg-brand-gold/20',
  RH: 'bg-sky-100 text-sky-900 hover:bg-sky-100',
  SIRH: 'bg-violet-100 text-violet-900 hover:bg-violet-100',
  OTHER: 'bg-gray-100 text-gray-800 hover:bg-gray-100',
};

export const CONTACT_TYPE_VARIANT = {
  GENERAL: 'bg-slate-100 text-slate-800 hover:bg-slate-100',
  NEWSLETTER: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100',
};
