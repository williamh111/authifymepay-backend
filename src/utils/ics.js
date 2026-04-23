// -----------------------------------------------------------------------------
// src/utils/ics.js
// Générateur minimaliste de fichiers iCalendar (.ics) pour les RDV.
//
// Usage : le endpoint GET /api/appointments/:id/ics renvoie un .ics généré
// à la volée. Aucune lib externe, ~40 lignes.
//
// Spec : RFC 5545. On implémente le strict nécessaire (VEVENT + VALARM).
// -----------------------------------------------------------------------------

'use strict';

// Échappement des caractères spéciaux iCalendar (;,\ et newline).
function escapeIcsText(text) {
  return String(text ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

// Format iCalendar DATE-TIME en UTC : YYYYMMDDTHHMMSSZ (pas de séparateurs).
function formatIcsDate(date) {
  const iso = new Date(date).toISOString();
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

// Génère le contenu d'un .ics pour un RDV.
// - uid : identifiant unique (ex : id du Appointment)
// - start : Date ou ISO string, début du RDV
// - durationMinutes : durée
// - summary : titre court (ex : "RDV AuthifyMe Pay")
// - description : description longue (peut contenir un lien d'annulation)
// - organizerEmail / attendeeEmail : optionnels
//
// Retourne une string terminée par CRLF (la RFC l'exige).
function generateICS({
  uid,
  start,
  durationMinutes = 20,
  summary,
  description = '',
  organizerEmail,
  attendeeEmail,
}) {
  const startDate = new Date(start);
  const endDate = new Date(startDate.getTime() + durationMinutes * 60_000);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AuthifyMe Pay//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}@authifymepay.fr`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(startDate)}`,
    `DTEND:${formatIcsDate(endDate)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
  ];
  if (organizerEmail) {
    lines.push(`ORGANIZER;CN=AuthifyMe Pay:mailto:${organizerEmail}`);
  }
  if (attendeeEmail) {
    lines.push(`ATTENDEE;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED:mailto:${attendeeEmail}`);
  }
  // Rappel 30 min avant.
  lines.push(
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Rappel RDV AuthifyMe Pay',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  );
  return lines.join('\r\n') + '\r\n';
}

module.exports = { generateICS };
