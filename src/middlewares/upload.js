// -----------------------------------------------------------------------------
// src/middlewares/upload.js
// Configuration multer pour l'upload de CV.
//
// Contraintes :
//   - PDF uniquement (extension + mime type)
//   - Taille max 5 Mo
//   - Nom de fichier = cuid aléatoire (pas le nom original → pas de path traversal)
//   - Stockage dans /uploads/cvs/ (créé automatiquement, gitignoré)
//
// Les erreurs multer (fichier trop gros, mauvais type) sont converties en
// ValidationError pour que le handler central renvoie du 400 cohérent.
// -----------------------------------------------------------------------------

'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');

const { ValidationError } = require('../utils/errors');

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 Mo (CV)
const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2 Mo (cover image article)
const CV_DIR = path.join(process.cwd(), 'uploads', 'cvs');
const ARTICLE_IMG_DIR = path.join(process.cwd(), 'uploads', 'articles');

// Création des dossiers au chargement du module (no-op s'ils existent déjà).
fs.mkdirSync(CV_DIR, { recursive: true });
fs.mkdirSync(ARTICLE_IMG_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, CV_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

function pdfFileFilter(req, file, cb) {
  const isPdfMime = file.mimetype === 'application/pdf';
  const isPdfExt = path.extname(file.originalname).toLowerCase() === '.pdf';
  if (isPdfMime && isPdfExt) return cb(null, true);
  // On ne throw pas : multer passe l'erreur via cb, qu'on attrapera plus tard.
  return cb(new ValidationError('Seuls les fichiers PDF sont acceptés.'));
}

// Instance réutilisable — on l'exporte plutôt que de la reconfigurer ailleurs.
const cvUpload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: pdfFileFilter,
});

// Helper : traduit une erreur multer brute en ValidationError (message FR).
function toValidationError(err) {
  if (err instanceof ValidationError) return err;
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return new ValidationError('Fichier trop volumineux (5 Mo max).');
  }
  if (err?.code === 'LIMIT_UNEXPECTED_FILE') {
    return new ValidationError(`Champ fichier inattendu : "${err.field}".`);
  }
  return new ValidationError(err?.message || 'Upload invalide.');
}

// Wrapper qui :
//   - lance multer,
//   - convertit ses erreurs spécifiques en ValidationError,
//   - expose un chemin URL public dans req.file.publicUrl.
function uploadSingleCv(req, res, next) {
  cvUpload.single('cv')(req, res, (err) => {
    if (err) return next(toValidationError(err));
    if (!req.file) {
      return next(new ValidationError('Aucun fichier "cv" fourni.'));
    }
    // Chemin public servi en statique par src/server.js.
    req.file.publicUrl = `/uploads/cvs/${req.file.filename}`;
    next();
  });
}

// Middleware pour le shim /send-candidature.php.
//
// Accepte DEUX champs fichiers optionnels :
//   - "cv"                 : 1 PDF max, 5 Mo (obligatoire côté front, mais
//                             le backend tolère l'absence — le candidat
//                             peut compléter plus tard via /api/candidates/:id/cv).
//   - "lettre_motivation"  : 1 PDF max, 5 Mo (optionnel).
//
// Les fichiers sont stockés dans /uploads/cvs/ avec un nom UUID (même
// directory qu'un upload authentifié pour simplifier).
//
// À la sortie :
//   - req.files.cv?.[0]?.publicUrl                 → chemin du CV (si fourni)
//   - req.files.lettre_motivation?.[0]?.publicUrl  → chemin de la LM (si fournie)
function uploadCandidatureFiles(req, res, next) {
  const handler = cvUpload.fields([
    { name: 'cv', maxCount: 1 },
    { name: 'lettre_motivation', maxCount: 1 },
  ]);
  handler(req, res, (err) => {
    if (err) return next(toValidationError(err));
    // Enrichit chaque fichier reçu avec son URL publique.
    if (req.files?.cv?.[0]) {
      req.files.cv[0].publicUrl = `/uploads/cvs/${req.files.cv[0].filename}`;
    }
    if (req.files?.lettre_motivation?.[0]) {
      req.files.lettre_motivation[0].publicUrl =
        `/uploads/cvs/${req.files.lettre_motivation[0].filename}`;
    }
    next();
  });
}

// --- Upload cover image d'article ---------------------------------------
// JPG / PNG / WebP, 2 Mo max. Stockage dans uploads/articles/.
const ARTICLE_IMG_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const articleImageStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, ARTICLE_IMG_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

function articleImageFileFilter(req, file, cb) {
  if (ARTICLE_IMG_MIMES.has(file.mimetype)) return cb(null, true);
  return cb(new ValidationError('Format invalide. Formats acceptés : JPG, PNG, WebP.'));
}

const articleImageUpload = multer({
  storage: articleImageStorage,
  limits: { fileSize: MAX_IMAGE_SIZE },
  fileFilter: articleImageFileFilter,
});

function uploadArticleCover(req, res, next) {
  articleImageUpload.single('image')(req, res, (err) => {
    if (err) return next(toValidationError(err));
    if (!req.file) {
      return next(new ValidationError('Aucune image "image" fournie.'));
    }
    req.file.publicUrl = `/uploads/articles/${req.file.filename}`;
    next();
  });
}

module.exports = {
  uploadSingleCv,
  uploadCandidatureFiles,
  uploadArticleCover,
  CV_DIR,
  ARTICLE_IMG_DIR,
  MAX_FILE_SIZE,
  MAX_IMAGE_SIZE,
};
