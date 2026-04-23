// -----------------------------------------------------------------------------
// src/controllers/legacy.controller.js
// Shims de compatibilité avec le front existant (dossier /references).
//
// Ces handlers exposent les anciens endpoints PHP (send-booking.php,
// send-candidature.php, send-contact.php) en conservant EXACTEMENT :
//   - les noms de champs en français acceptés en entrée (prenom, nom, telephone...) ;
//   - le format de réponse { ok: true, ... } / { ok: false, error: "msg" } ;
//   - les codes HTTP historiques (201 created, 409 conflict recharge le calendrier).
//
// Toute la logique métier est déléguée aux services REST. Zéro duplication.
// Le jour où le front migre vers /api/*, ce fichier entier devient débranché
// en une ligne dans src/server.js.
// -----------------------------------------------------------------------------

'use strict';

const appointmentsService = require('../services/appointments.service');
const candidatesService = require('../services/candidates.service');
const jobsService = require('../services/jobs.service');
const contactService = require('../services/contact.service');
const {
  mapDomaineToRoleType,
  mapMobiliteToWorkMode,
  mapDispoToAvailability,
  mapExperienceToYears,
  parseSalaryRange,
  detectContactType,
  mapBookingModeToAppointmentType,
} = require('../utils/mapping');
const { AppError } = require('../utils/errors');

// Helpers de réponse format { ok, ... }.
function ok(res, status, payload = {}) {
  res.status(status).json({ ok: true, ...payload });
}
function fail(res, status, error) {
  res.status(status).json({ ok: false, error });
}

// Détection de honeypot partagée (tous les formulaires du front ont un
// champ caché `website` anti-bot).
function isBot(req) {
  return Boolean(req.body?.website) || Boolean(req.body?.url);
}

// --- POST /send-booking.php?action=book -----------------------------------
async function legacyBookingDispatch(req, res, next) {
  try {
    const action = req.query.action;

    if (action === 'busy') {
      return legacyBusy(req, res);
    }
    if (action === 'count') {
      return legacyCount(req, res);
    }
    if (action === 'book') {
      return legacyBook(req, res);
    }
    return fail(res, 400, 'Action inconnue. Attendu : action=book|busy|count.');
  } catch (err) {
    return next(err);
  }
}

async function legacyBusy(req, res) {
  const { from, to } = req.query;
  if (!from || !to) return fail(res, 400, 'Paramètres from et to requis.');
  const busy = await appointmentsService.listBusySlots(from, to);
  return ok(res, 200, { busy });
}

async function legacyCount(req, res) {
  const count = await appointmentsService.countLast30Days();
  // Le widget affiche `data.count` en priorité, et `data.real` existait dans
  // le PHP historique. On garde les deux pour compat maximale.
  return ok(res, 200, { count, real: count });
}

async function legacyBook(req, res) {
  if (isBot(req)) {
    // Silencieux : on renvoie 200 OK sans persister.
    return ok(res, 200, { bookingId: null, duration: 0, silent: true });
  }

  // Champs front : prenom, nom, email, telephone, type, date (YYYY-MM-DD),
  // time (HH:MM), mode (phone|visio), societe, poste, message, gdpr (="1"), ...
  const {
    prenom,
    nom,
    email,
    telephone,
    type: businessType, // non stocké (business category)
    date,
    time,
    mode,
    message,
    gdpr,
  } = req.body;

  if (!prenom || !nom || !email || !telephone) {
    return fail(res, 400, 'Prénom, nom, email et téléphone requis.');
  }
  if (!date || !time) {
    return fail(res, 400, 'Date et heure requises.');
  }
  if (!gdpr) {
    return fail(res, 400, 'Vous devez accepter la politique de confidentialité.');
  }

  // Durée par type business (alignée avec CONFIG du widget front).
  const DURATIONS = { entreprise: 20, transition: 15, sirh: 20, candidat: 30, autre: 15 };
  const durationMinutes = DURATIONS[businessType] || 20;

  // Combine date + time en ISO local → ISO UTC.
  const scheduledAtLocal = new Date(`${date}T${time}:00`);
  if (Number.isNaN(scheduledAtLocal.getTime())) {
    return fail(res, 400, 'Date ou heure invalide.');
  }

  const notes = [
    `Type business : ${businessType || 'non précisé'}`,
    req.body.societe ? `Société : ${req.body.societe}` : null,
    req.body.poste ? `Poste : ${req.body.poste}` : null,
    message ? `Message : ${message}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const appointment = await appointmentsService.createAppointment({
      type: mapBookingModeToAppointmentType(mode),
      scheduledAt: scheduledAtLocal.toISOString(),
      durationMinutes,
      notes,
      email,
      firstName: prenom,
      lastName: nom,
      phone: telephone,
      consentRgpd: true, // le champ gdpr du front sert de consentement
    });
    return ok(res, 201, {
      bookingId: appointment.id,
      duration: appointment.durationMinutes,
      // Liens qui pointent vers les endpoints REST équivalents.
      ics_url: `/api/appointments/${appointment.id}/ics`,
      cancel_url: null, // non implémenté — étape future (token d'annulation par email)
      email_ok: null, // pas d'email réel à cette étape
    });
  } catch (err) {
    if (err instanceof AppError && err.status === 409) {
      // Le widget front recharge les créneaux sur 409.
      return fail(res, 409, err.message);
    }
    throw err;
  }
}

// --- POST /send-candidature.php -------------------------------------------
// Multipart avec :
//   - champs texte (prenom, nom, email, ...)
//   - cv                : PDF, ≤ 5 Mo, OPTIONNEL côté backend (requis côté front)
//   - lettre_motivation : PDF, ≤ 5 Mo, OPTIONNEL
//
// Les fichiers sont parsés et sauvegardés par le middleware uploadCandidatureFiles
// (voir legacy.routes.js). On récupère ici leurs URLs publiques pour :
//   - persister Candidate.cvUrl ;
//   - logger l'URL de la lettre de motivation (pas de champ DB dédié à ce
//     stade — l'ajout d'une colonne `coverLetterUrl` sur Candidate est
//     prévu dans une étape ultérieure si besoin de la servir).
async function legacyCandidature(req, res, next) {
  try {
    if (isBot(req)) {
      return ok(res, 200, { silent: true });
    }

    const {
      prenom,
      nom,
      email,
      telephone,
      linkedin,
      domaine,
      poste,
      experience,
      niveau, // CSV
      localisation,
      mobilite,
      disponibilite,
      salaire,
      contrats, // CSV
      pitch,
      consent,
    } = req.body;

    if (!prenom || !nom || !email) {
      return fail(res, 400, 'Prénom, nom et email requis.');
    }
    if (!consent) {
      return fail(res, 400, 'Le consentement RGPD est obligatoire.');
    }

    // Fichiers uploadés (optionnels côté backend).
    const cvFile = req.files?.cv?.[0];
    const letterFile = req.files?.lettre_motivation?.[0];
    const cvUrl = cvFile?.publicUrl ?? null;
    const letterUrl = letterFile?.publicUrl ?? null;

    // Mappings FR → EN
    const roleType = mapDomaineToRoleType(domaine) || 'OTHER';
    const workMode = mapMobiliteToWorkMode(mobilite) || 'FLEX';
    const availability = mapDispoToAvailability(disponibilite) || 'ON_OPPORTUNITY';
    const experienceYears = mapExperienceToYears(experience);
    const { min: salaryExpectedMin, max: salaryExpectedMax } = parseSalaryRange(salaire);

    const candidate = await candidatesService.createCandidate({
      email,
      firstName: prenom,
      lastName: nom,
      phone: telephone || '',
      roleType,
      experienceYears,
      salaryExpectedMin,
      salaryExpectedMax,
      salaryRangeRaw: salaire || null,
      workMode,
      locationPreference: localisation || null,
      availability,
      linkedin: linkedin || null,
      pitch: pitch || null,
      currentPosition: poste || null,
      contractTypes: contrats || null,
      levels: niveau || null,
      cvUrl,
      consentRgpd: true,
    });

    if (letterUrl) {
      // Pas de champ dédié en DB (encore). On trace pour l'admin.
      console.log(
        `[LEGACY CANDIDATURE] Lettre de motivation reçue pour candidate=${candidate.id} → ${letterUrl}`
      );
    }

    // Si le front a fourni un `poste` ciblé et qu'on trouve un Job matching
    // (par titre exact), on crée aussi une JobApplication. Sinon, c'est une
    // candidature spontanée simple.
    // Note : on ne cherche PAS par fuzzy-match pour éviter les faux positifs.
    let application = null;
    if (poste && typeof poste === 'string') {
      const prisma = require('../database/client');
      const matchingJob = await prisma.job.findFirst({
        where: { title: poste, status: 'OPEN' },
      });
      if (matchingJob) {
        application = await jobsService.applyToJob(
          matchingJob.id,
          {
            firstName: prenom,
            lastName: nom,
            email,
            phone: telephone || null,
            message: pitch || null,
          },
          { authUser: null }
        );
      }
    }

    return ok(res, 201, {
      candidateId: candidate.id,
      applicationId: application?.id || null,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return fail(res, err.status, err.message);
    }
    return next(err);
  }
}

// --- POST /send-contact.php -----------------------------------------------
async function legacyContact(req, res, next) {
  try {
    if (isBot(req)) {
      return ok(res, 200, { silent: true });
    }
    const { prenom, nom, email, sujet, message } = req.body;
    if (!email || !message) {
      return fail(res, 400, 'Email et message requis.');
    }
    const contact = await contactService.createContact({
      firstName: prenom || null,
      lastName: nom || null,
      email,
      subject: sujet || null,
      message,
      ip: req.ip,
      type: detectContactType(sujet),
    });
    return ok(res, 201, { contactId: contact.id });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  legacyBookingDispatch,
  legacyCandidature,
  legacyContact,
};
