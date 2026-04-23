// -----------------------------------------------------------------------------
// src/routes/legacy.routes.js
// Compat shims pour le front existant (dossier /references).
//
// Expose trois endpoints aux URLs historiques PHP, et renvoie des réponses
// au format { ok, ... } / { ok: false, error } attendu par le front.
//
// Monter ce router à la RACINE (app.use('/', legacyRoutes)) dans server.js.
// Débrancher = commenter cette seule ligne de montage.
// -----------------------------------------------------------------------------

'use strict';

const express = require('express');
const multer = require('multer');

const ctrl = require('../controllers/legacy.controller');
const {
  publicWriteLimiter,
  appointmentsPublicLimiter,
  contactLimiter,
} = require('../middlewares/rateLimit');
const { uploadCandidatureFiles } = require('../middlewares/upload');
const { AppError } = require('../utils/errors');

// Pour les shims qui reçoivent du FormData SANS fichier (booking, contact).
// multer().none() parse les champs texte et rejette toute pièce jointe.
const multipartNoFiles = multer().none();

const router = express.Router();

// GET  /send-booking.php?action=busy|count (pas de body)
// POST /send-booking.php?action=book  (multipart/form-data depuis le widget,
//                                       pas de fichier attendu)
router.get('/send-booking.php', appointmentsPublicLimiter, ctrl.legacyBookingDispatch);
router.post(
  '/send-booking.php',
  publicWriteLimiter,
  multipartNoFiles,
  ctrl.legacyBookingDispatch
);

// POST /send-candidature.php  (multipart avec cv et lettre_motivation PDF).
// uploadCandidatureFiles enregistre les PDF sur disque + enrichit req.files.
router.post(
  '/send-candidature.php',
  publicWriteLimiter,
  uploadCandidatureFiles,
  ctrl.legacyCandidature
);

// POST /send-contact.php  (multipart/form-data depuis les landing pages,
//                          pas de fichier).
router.post('/send-contact.php', contactLimiter, multipartNoFiles, ctrl.legacyContact);

// -----------------------------------------------------------------------------
// Handler d'erreur ROUTER-LEVEL (scope : routes /send-*.php uniquement).
//
// Toutes les erreurs qui remontent depuis les middlewares / contrôleurs
// montés ci-dessus sont formatées au format legacy attendu par le front :
//   { ok: false, error: "message FR" }
//
// Le handler global de src/server.js (format REST { error, code, message })
// n'est JAMAIS invoqué pour ces routes — cohérence garantie avec le widget
// front qui lit `data.error`.
// -----------------------------------------------------------------------------
router.use((err, req, res, _next) => {
  // Erreurs applicatives typées : on conserve le status HTTP et le message.
  if (err instanceof AppError) {
    return res.status(err.status).json({ ok: false, error: err.message });
  }
  // Tout le reste (erreur inattendue) : on log côté serveur, on expose
  // un message générique côté client pour ne pas fuiter de détails.
  console.error('[LEGACY ERREUR NON GÉRÉE]', err);
  return res.status(500).json({
    ok: false,
    error: 'Erreur interne. Merci de réessayer dans quelques instants.',
  });
});

module.exports = router;
