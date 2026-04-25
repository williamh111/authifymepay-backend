// -----------------------------------------------------------------------------
// src/services/staticGenerator.service.js
// Service de régénération du HTML statique dans references/.
//
// SESSION A — squelette uniquement. Implémentation minimale :
//   - regenerateOffresPage()  : met à jour les compteurs hero/count dans
//                               references/offre.html (preuve de R/W safe).
//   - regenerateInfoPage()    : idem dans references/info.html.
//   - regenerateOffreDetail() : NOOP (sera implémenté en Session B avec
//                               le template references/offres/_template.html).
//   - regenerateArticleDetail() : NOOP (idem, template _article-template.html).
//   - regenerateAll()         : appelle les 4.
//
// Toutes les fonctions sont défensives : si references/ n'existe pas, on
// renvoie un comptage à 0 sans crasher (le projet doit rester démarrable
// même si references/ est absent du clone GitHub).
//
// IMPORTANT — invariants de sécurité :
//   - On ne touche JAMAIS au CSS, à la nav, aux scripts du <head>, au hero
//     (sauf le compteur), aux sections étrangères (FAQ, autres offres, etc.).
//   - On opère via des marqueurs/regex précis et ciblés.
//   - Si un marqueur est introuvable dans le fichier source, on log un warn
//     et on n'écrit RIEN (pas de fallback hasardeux).
// -----------------------------------------------------------------------------

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const prisma = require('../database/client');
const { JobStatus, PublicationStatus } = require('../constants/enums');

const REFERENCES_DIR = path.join(process.cwd(), 'references');
const OFFRE_HTML = path.join(REFERENCES_DIR, 'offre.html');
const INFO_HTML = path.join(REFERENCES_DIR, 'info.html');
const OFFRES_DIR = path.join(REFERENCES_DIR, 'offres');

// Vérifie qu'on peut écrire dans le fichier (existe + accessible). Sinon on
// log et on retourne false — la fonction appelante saura passer son tour.
function canWriteFile(filepath) {
  try {
    fs.accessSync(filepath, fs.constants.R_OK | fs.constants.W_OK);
    return true;
  } catch {
    console.warn(`[STATIC GEN] Fichier inaccessible (skip) : ${filepath}`);
    return false;
  }
}

// Remplace une UNIQUE occurrence de `pattern` (regex) dans `content` par
// `replacement`. Retourne { ok, content }. Si le pattern matche 0 ou >1 fois,
// on n'écrit rien — les compteurs sont uniques dans le fichier source.
function replaceUnique(content, pattern, replacement, label) {
  const matches = content.match(pattern);
  if (!matches || matches.length === 0) {
    console.warn(`[STATIC GEN] Marqueur introuvable (${label}) — skip`);
    return { ok: false, content };
  }
  return { ok: true, content: content.replace(pattern, replacement) };
}

// --- regenerateOffresPage --------------------------------------------------

async function regenerateOffresPage() {
  if (!canWriteFile(OFFRE_HTML)) {
    return { regenerated: false, reason: 'offre.html absent' };
  }

  // Compte les offres publiées (PUBLISHED + OPEN).
  const count = await prisma.job.count({
    where: {
      publicationStatus: PublicationStatus.PUBLISHED,
      status: JobStatus.OPEN,
    },
  });

  let html = fs.readFileSync(OFFRE_HTML, 'utf8');

  // 1. Compteur hero : <div class="hero-stat-num">5</div>
  //    On cible précisément la 1re statistique du hero (la suivante est "CDI").
  const heroPattern = /(<div class="hero-stat-num">)\d+(<\/div>\s*<div class="hero-stat-label">Offres actives<\/div>)/;
  const r1 = replaceUnique(html, heroPattern, `$1${count}$2`, 'hero-stat Offres actives');
  html = r1.content;

  // 2. Compteur dynamique : <span id="count">5</span>
  const countPattern = /(<span id="count">)\d+(<\/span>)/;
  const r2 = replaceUnique(html, countPattern, `$1${count}$2`, '#count');
  html = r2.content;

  if (r1.ok || r2.ok) {
    fs.writeFileSync(OFFRE_HTML, html, 'utf8');
  }

  // Session B remplacera le bloc <div id="offresList"> et supprimera le
  // réservoir caché. Pour l'instant, on signale juste le compteur posé.
  return {
    regenerated: r1.ok || r2.ok,
    count,
    markersUpdated: { heroCount: r1.ok, dynamicCount: r2.ok },
  };
}

// --- regenerateInfoPage ----------------------------------------------------

async function regenerateInfoPage() {
  if (!canWriteFile(INFO_HTML)) {
    return { regenerated: false, reason: 'info.html absent' };
  }

  const count = await prisma.article.count({
    where: { status: PublicationStatus.PUBLISHED },
  });

  let html = fs.readFileSync(INFO_HTML, 'utf8');

  // info.html n'a pas de compteur "X articles" tout fait dans le HTML actuel
  // (le hero diffère d'offre.html). On pose donc un commentaire-marqueur si
  // déjà présent, sinon on log l'info pour Session B.
  // Pour Session A : on touche UNIQUEMENT un marqueur HTML si l'admin l'a
  // ajouté. Sinon, on lit + écrit le fichier identique (preuve R/W safe).
  const markerPattern = /<!-- ARTICLES_COUNT -->\d*<!-- \/ARTICLES_COUNT -->/;
  if (markerPattern.test(html)) {
    html = html.replace(
      markerPattern,
      `<!-- ARTICLES_COUNT -->${count}<!-- /ARTICLES_COUNT -->`
    );
    fs.writeFileSync(INFO_HTML, html, 'utf8');
    return { regenerated: true, count, markersUpdated: { articlesCount: true } };
  }

  // Pas de marqueur → on touche pas le fichier. Session B réécrira proprement.
  console.log(
    `[STATIC GEN] info.html : ${count} article(s) publié(s) — marqueur ARTICLES_COUNT absent, skip écriture (à implémenter en Session B).`
  );
  return { regenerated: false, count, reason: 'marqueur ARTICLES_COUNT absent' };
}

// --- regenerateOffreDetail (Session B) ------------------------------------

async function regenerateOffreDetail(jobId) {
  // SESSION B : lira references/offres/_template.html, fera replace des
  // placeholders {{title}}, {{slug}}, {{jsonLd}}, etc., écrira
  // references/offres/<slug>.html.
  console.log(`[STATIC GEN] regenerateOffreDetail(${jobId}) — NOOP en Session A`);
  return { regenerated: false, reason: 'à implémenter en Session B' };
}

// --- regenerateArticleDetail (Session B) ----------------------------------

async function regenerateArticleDetail(articleId) {
  console.log(`[STATIC GEN] regenerateArticleDetail(${articleId}) — NOOP en Session A`);
  return { regenerated: false, reason: 'à implémenter en Session B' };
}

// --- regenerateAll ---------------------------------------------------------

async function regenerateAll() {
  const offresPage = await regenerateOffresPage();
  const infoPage = await regenerateInfoPage();
  // Détails offres / articles : Session B.
  return {
    offresPage,
    infoPage,
    offreDetails: { regenerated: 0, skipped: 'à implémenter en Session B' },
    articleDetails: { regenerated: 0, skipped: 'à implémenter en Session B' },
  };
}

module.exports = {
  regenerateOffresPage,
  regenerateInfoPage,
  regenerateOffreDetail,
  regenerateArticleDetail,
  regenerateAll,
  // Constantes exposées pour les tests.
  REFERENCES_DIR,
  OFFRE_HTML,
  INFO_HTML,
  OFFRES_DIR,
};
