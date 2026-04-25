// -----------------------------------------------------------------------------
// src/services/staticGenerator.service.js
// Régénération du HTML statique dans references/ depuis la DB.
//
// Stratégie :
//   - Listing pages (offre.html, info.html) : on conserve le fichier d'origine
//     et on remplace UNIQUEMENT les zones marquées par <!-- *_START --> / END.
//     Compteurs hero remplacés par regex unique. Le reste (CSS, hero, nav,
//     filtres, FAQ, CTAs) est strictement intact.
//
//   - Pages détail (offres/<slug>.html, article-<slug>.html) : on lit un
//     template (_template.html, _article-template.html), on substitue
//     {{placeholders}} et marqueurs conditionnels, on écrit le fichier final.
//
// Sécurité : si un marqueur est introuvable, on log un warn et on n'écrit
// rien. Mieux vaut zéro régénération qu'un fichier corrompu.
// -----------------------------------------------------------------------------

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const prisma = require('../database/client');
const {
  JobStatus,
  PublicationStatus,
  ArticleCategory,
  ROLE_TYPE_TO_LABEL,
  ROLE_TYPE_TO_CATEGORY_SLUG,
} = require('../constants/enums');
const {
  buildJobPostingJsonLd,
  buildArticleJsonLd,
  jsonLdToScript,
} = require('../utils/jsonld');

// --- Chemins -------------------------------------------------------------

const REFERENCES_DIR = path.join(process.cwd(), 'references');
const OFFRE_HTML = path.join(REFERENCES_DIR, 'offre.html');
const INFO_HTML = path.join(REFERENCES_DIR, 'info.html');
const OFFRES_DIR = path.join(REFERENCES_DIR, 'offres');
const OFFRE_TEMPLATE = path.join(OFFRES_DIR, '_template.html');
const ARTICLE_TEMPLATE = path.join(REFERENCES_DIR, '_article-template.html');

// --- Helpers HTML --------------------------------------------------------

// Échappement HTML pour les valeurs textuelles insérées dans le DOM.
function htmlEscape(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Échappement pour insertion dans un attribut `onclick="ouvrirModal('...')"`.
// On échappe les apostrophes simples + caractères HTML.
function jsAttrEscape(s) {
  return htmlEscape(s).replace(/'/g, '&#39;');
}

// Lit un fichier en UTF-8, retourne null si absent (sans throw).
function readSafe(filepath) {
  try {
    return fs.readFileSync(filepath, 'utf8');
  } catch {
    return null;
  }
}

// Écrit un fichier en UTF-8. Crée le dossier parent si nécessaire.
function writeSafe(filepath, content) {
  fs.mkdirSync(path.dirname(filepath), { recursive: true });
  fs.writeFileSync(filepath, content, 'utf8');
}

// Remplace UNE seule occurrence de pattern (regex). Retourne {ok, content}.
// ok=false si pattern introuvable ou ambigu — appelant doit ne pas écrire.
function replaceUnique(content, pattern, replacement, label) {
  const matches = content.match(pattern);
  if (!matches || matches.length === 0) {
    console.warn(`[STATIC GEN] Marqueur introuvable (${label}) — skip`);
    return { ok: false, content };
  }
  return { ok: true, content: content.replace(pattern, replacement) };
}

// Remplace tout ce qui se trouve entre <!-- TAG_START --> et <!-- TAG_END -->
// par le contenu fourni. Conserve les marqueurs (réutilisables).
function replaceBetweenMarkers(content, tag, newInner, label) {
  const pattern = new RegExp(
    `(<!--\\s*${tag}_START\\s*-->)([\\s\\S]*?)(<!--\\s*${tag}_END\\s*-->)`,
    'g'
  );
  if (!pattern.test(content)) {
    console.warn(`[STATIC GEN] Marqueurs ${tag}_START/END introuvables (${label}) — skip`);
    return { ok: false, content };
  }
  // Réinitialise lastIndex après .test()
  pattern.lastIndex = 0;
  return {
    ok: true,
    content: content.replace(pattern, `$1\n${newInner}\n$3`),
  };
}

// Évalue un bloc conditionnel <!-- IF_X_START -->...<!-- IF_X_END -->.
// Si keep=true, supprime juste les marqueurs ; sinon supprime tout le bloc.
function processConditional(content, tag, keep) {
  const pattern = new RegExp(
    `<!--\\s*IF_${tag}_START\\s*-->([\\s\\S]*?)<!--\\s*IF_${tag}_END\\s*-->`,
    'g'
  );
  return content.replace(pattern, keep ? '$1' : '');
}

// Remplace tous les {{placeholder}} dans une chaîne par les valeurs du dict.
// Les valeurs sont automatiquement html-escapées sauf si la clé est dans rawKeys.
function applyPlaceholders(content, values, rawKeys = new Set()) {
  return content.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
    if (!(key in values)) return ''; // placeholder inconnu → vide
    const v = values[key];
    if (v === null || v === undefined) return '';
    return rawKeys.has(key) ? String(v) : htmlEscape(v);
  });
}

// Convertit un texte multilignes en <li>...</li>...
function multilineToListItems(text) {
  if (!text) return '';
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `          <li>${htmlEscape(line)}</li>`)
    .join('\n');
}

// --- Builders pour cards / liens ----------------------------------------

// Card .sv-card pour offre.html (listing).
function buildSvCard(job) {
  const categorySlug = ROLE_TYPE_TO_CATEGORY_SLUG[job.roleType] || 'autre';
  const categoryLabel = ROLE_TYPE_TO_LABEL[job.roleType] || 'Autre';
  const dataPoste = jsAttrEscape(`${job.title} — ${job.location}`);
  const salaryLine = job.salaryDisplay
    ? `<span>💰 ${htmlEscape(job.salaryDisplay)}</span>`
    : '';
  const levelTag = job.level
    ? `<span class="sv-tag sv-tag-level">${htmlEscape(job.level)}</span>`
    : '';
  // Description courte : 1ère ligne de description, tronquée à 90 chars.
  const firstLine = (job.description || '').split('\n')[0].trim();
  const shortDesc = firstLine.length > 90 ? firstLine.slice(0, 87) + '…' : firstLine;

  return `        <a href="offres/${htmlEscape(job.slug)}.html" class="sv-card" data-slug="${htmlEscape(job.slug)}" data-category="${categorySlug}" data-poste="${dataPoste}">
          <div class="sv-card-badge">${htmlEscape(job.contractType || 'CDI')}</div>
          <h3 class="sv-card-title">${htmlEscape(job.title)}</h3>
          <div class="sv-card-meta"><span>📍 ${htmlEscape(job.location)}</span>${salaryLine}</div>
          <div class="sv-card-tags"><span class="sv-tag sv-tag-${categorySlug}">${htmlEscape(categoryLabel)}</span>${levelTag}</div>
          <p class="sv-card-desc">${htmlEscape(shortDesc)}</p>
          <span class="sv-card-arrow">→</span>
        </a>`;
}

// Card .article-card pour info.html.
function buildArticleCard(article) {
  const dateStr = formatDateFR(article.publishedAt || article.createdAt);
  const tagSuffix = article.tag ? ` · ${htmlEscape(article.tag)}` : '';
  const slugAttr = jsAttrEscape(`article-${article.slug}.html`);
  const titleAttr = jsAttrEscape(article.title);

  return `      <article class="article-card" data-cat="${htmlEscape(article.category)}">
        <div class="article-card-top"></div>
        <div class="article-card-body">
          <div class="article-cat-line">
            <span class="article-cat">${htmlEscape(article.category)}${tagSuffix}</span>
            <span class="article-date">${htmlEscape(dateStr)}</span>
          </div>
          <h3 class="article-title">${htmlEscape(article.title)}</h3>
          <p class="article-excerpt">${htmlEscape(article.excerpt)}</p>
          <div class="article-meta">
            <div class="author-badge">A</div>
            <span class="author-name">AuthifyMe Pay</span>
            <span class="reading-time">${article.readingTime || 5} min</span>
          </div>
        </div>
        <div class="article-footer">
          <a href="article-${htmlEscape(article.slug)}.html" class="article-read">Lire l'article <span>→</span></a>
          <div class="share-icons">
            <a href="#" data-linkedin onclick="shareLI(event,'${slugAttr}','${titleAttr}')" aria-label="Partager LinkedIn"><svg viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.268 2.37 4.268 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.063 2.063 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg></a>
            <a href="#" onclick="copyLink(event,'${slugAttr}')" aria-label="Copier le lien"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></a>
          </div>
        </div>
      </article>`;
}

// Card "autre offre" pour le bottom des pages détail.
function buildOtherOfferCard(job) {
  const categoryLabel = ROLE_TYPE_TO_LABEL[job.roleType] || 'Autre';
  const meta = job.salaryDisplay
    ? `📍 ${htmlEscape(job.location)} · 💰 ${htmlEscape(job.salaryDisplay)}`
    : `📍 ${htmlEscape(job.location)}`;
  return `      <a href="${htmlEscape(job.slug)}.html" class="other-card">
        <div class="other-card-badge">${htmlEscape(job.contractType || 'CDI')} · ${htmlEscape(categoryLabel)}</div>
        <div class="other-card-title">${htmlEscape(job.title)}</div>
        <div class="other-card-meta">${meta}</div>
        <div class="other-card-arrow">Voir l'offre →</div>
      </a>`;
}

// Card "à lire aussi" pour pages détail article.
function buildRelatedArticleCard(article) {
  return `          <a href="article-${htmlEscape(article.slug)}.html" class="related-card"><div class="related-cat cat-${htmlEscape(article.category)}">${htmlEscape(article.category)}</div><div class="related-title">${htmlEscape(article.title)}</div></a>`;
}

// Format date FR : "5 janvier 2026"
const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function formatDateFR(d) {
  if (!d) return '';
  const date = new Date(d);
  return `${date.getDate()} ${MONTHS_FR[date.getMonth()]} ${date.getFullYear()}`;
}

function formatDateIso(d) {
  if (!d) return '';
  return new Date(d).toISOString().slice(0, 10);
}

// =========================================================================
// regenerateOffresPage : compteurs + bloc <div id="offresList">
// =========================================================================

async function regenerateOffresPage() {
  const html0 = readSafe(OFFRE_HTML);
  if (!html0) {
    return { regenerated: false, reason: 'offre.html absent' };
  }

  const jobs = await prisma.job.findMany({
    where: {
      publicationStatus: PublicationStatus.PUBLISHED,
      status: JobStatus.OPEN,
    },
    orderBy: { publishedAt: 'desc' },
  });
  const count = jobs.length;

  let html = html0;
  const updated = {};

  // 1. Compteur hero
  const heroPattern = /(<div class="hero-stat-num">)\d+(<\/div>\s*<div class="hero-stat-label">Offres actives<\/div>)/;
  const r1 = replaceUnique(html, heroPattern, `$1${count}$2`, 'hero-stat Offres actives');
  html = r1.content;
  updated.heroCount = r1.ok;

  // 2. Compteur dynamique (.offres-count)
  const countPattern = /(<span id="count">)\d+(<\/span>)/;
  const r2 = replaceUnique(html, countPattern, `$1${count}$2`, '#count');
  html = r2.content;
  updated.dynamicCount = r2.ok;

  // 3. Bloc <div id="offresList"> ... </div> entre les marqueurs.
  const cards = jobs.map(buildSvCard).join('\n');
  const inner = `    <div class="offres-list" id="offresList">\n${cards}\n    </div>`;
  const r3 = replaceBetweenMarkers(html, 'OFFRES_LIST', inner, 'offresList');
  html = r3.content;
  updated.list = r3.ok;

  if (updated.heroCount || updated.dynamicCount || updated.list) {
    writeSafe(OFFRE_HTML, html);
  }

  return { regenerated: updated.heroCount || updated.dynamicCount || updated.list, count, markersUpdated: updated };
}

// =========================================================================
// regenerateInfoPage : compteur + 3 sections par catégorie
// =========================================================================

async function regenerateInfoPage() {
  const html0 = readSafe(INFO_HTML);
  if (!html0) {
    return { regenerated: false, reason: 'info.html absent' };
  }

  const articles = await prisma.article.findMany({
    where: { status: PublicationStatus.PUBLISHED },
    orderBy: { publishedAt: 'desc' },
  });
  const count = articles.length;

  // Groupe par catégorie.
  const byCategory = {
    [ArticleCategory.PAIE]: [],
    [ArticleCategory.RH]: [],
    [ArticleCategory.SIRH]: [],
  };
  for (const a of articles) {
    if (byCategory[a.category]) byCategory[a.category].push(a);
  }

  let html = html0;
  const updated = {};

  // 1. Compteur (commentaire)
  const countPattern = /(<!--\s*ARTICLES_COUNT\s*-->)\d*(<!--\s*\/ARTICLES_COUNT\s*-->)/;
  const r1 = replaceUnique(html, countPattern, `$1${count}$2`, 'ARTICLES_COUNT');
  html = r1.content;
  updated.count = r1.ok;

  // 2. Reconstruction des 3 sections.
  const sectionTitles = {
    [ArticleCategory.PAIE]: 'Paie & ADP',
    [ArticleCategory.RH]: 'Ressources Humaines',
    [ArticleCategory.SIRH]: 'SIRH & Digital RH',
  };
  const sectionSubs = {
    [ArticleCategory.PAIE]: 'Réglementation, conformité, opérationnel',
    [ArticleCategory.RH]: 'Stratégie RH, droit social, management',
    [ArticleCategory.SIRH]: 'Outils, transformation, IA',
  };

  const sectionsHtml = [
    ArticleCategory.PAIE,
    ArticleCategory.RH,
    ArticleCategory.SIRH,
  ]
    .map((cat) => {
      const items = byCategory[cat];
      if (items.length === 0) {
        // Section vide : on la masque entièrement.
        return `<!-- ${cat} : aucune publication -->\n<section class="articles-section" style="display:none">\n  <div class="container">\n    <div class="section-head">\n      <h2><span>${sectionTitles[cat]}</span></h2>\n    </div>\n  </div>\n</section>`;
      }
      const cards = items.map(buildArticleCard).join('\n\n');
      return `<!-- ARTICLES ${cat.toUpperCase()} -->\n<section class="articles-section">\n  <div class="container">\n    <div class="section-head">\n      <h2><span>${sectionTitles[cat]}</span> — Veille métier</h2>\n      <span class="section-sub">${sectionSubs[cat]}</span>\n    </div>\n    <div class="articles-grid">\n\n${cards}\n\n    </div>\n  </div>\n</section>`;
    })
    .join('\n\n');

  const r2 = replaceBetweenMarkers(html, 'ARTICLES_LIST', sectionsHtml, '3 sections par catégorie');
  html = r2.content;
  updated.sections = r2.ok;

  if (updated.count || updated.sections) {
    writeSafe(INFO_HTML, html);
  }

  return {
    regenerated: updated.count || updated.sections,
    count,
    byCategory: Object.fromEntries(
      Object.entries(byCategory).map(([k, v]) => [k, v.length])
    ),
    markersUpdated: updated,
  };
}

// =========================================================================
// regenerateOffreDetail : génère references/offres/<slug>.html
// =========================================================================

async function regenerateOffreDetail(jobId) {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) {
    return { regenerated: false, reason: 'job introuvable' };
  }
  if (job.publicationStatus !== PublicationStatus.PUBLISHED) {
    return { regenerated: false, reason: 'job non PUBLISHED', slug: job.slug };
  }

  const template = readSafe(OFFRE_TEMPLATE);
  if (!template) {
    return { regenerated: false, reason: '_template.html absent' };
  }

  // Récupère 3 autres jobs publiés (pour la section "D'autres opportunités").
  const others = await prisma.job.findMany({
    where: {
      id: { not: job.id },
      publicationStatus: PublicationStatus.PUBLISHED,
      status: JobStatus.OPEN,
    },
    orderBy: { publishedAt: 'desc' },
    take: 3,
  });

  // Construit les valeurs.
  const categoryLabel = ROLE_TYPE_TO_LABEL[job.roleType] || 'Autre';
  const internalRef = `AMP-${job.slug.toUpperCase()}`;
  const firstDescLine = (job.description || '').split('\n')[0].trim();
  const metaDescription = `${job.title} — ${job.location} — ${job.contractType || 'CDI'}${job.salaryDisplay ? ' — ' + job.salaryDisplay : ''}. Postulez sous 72h.`.slice(0, 160);
  const ogDescription = (firstDescLine.length > 150
    ? firstDescLine.slice(0, 147) + '…'
    : firstDescLine
  ) || metaDescription;

  const values = {
    title: job.title,
    slug: job.slug,
    location: job.location,
    contractType: job.contractType || 'CDI',
    salaryDisplay: job.salaryDisplay || '',
    level: job.level || '',
    roleTypeLabel: categoryLabel,
    description: job.description,
    internalRef,
    metaDescription,
    ogDescription,
  };

  // Construit le JSON-LD JobPosting.
  const jobPostingLd = buildJobPostingJsonLd(job);
  // Surcharger url + identifier dans le LD.
  jobPostingLd.url = `https://authifymepay.fr/offres/${job.slug}.html`;
  jobPostingLd.identifier = {
    '@type': 'PropertyValue',
    name: 'AuthifyMe Pay',
    value: internalRef,
  };
  const ldStr = jsonLdToScript(jobPostingLd);

  // Substitutions.
  let html = template;

  // 1. Conditionnels (avant les listes pour qu'ils suppriment les blocs entiers
  //    si vides — sinon on ferait apparaître <ul></ul> vide).
  html = processConditional(html, 'MISSIONS', !!(job.missions && job.missions.trim()));
  html = processConditional(html, 'PROFILE', !!(job.profile && job.profile.trim()));
  html = processConditional(html, 'KEYPOINTS', !!(job.keyPoints && job.keyPoints.trim()));
  html = processConditional(html, 'WHYJOIN', !!(job.whyJoin && job.whyJoin.trim()));
  html = processConditional(html, 'SALARY', !!job.salaryDisplay);

  // 2. Listes à puces.
  html = html.replace(/<!--\s*MISSIONS_LIST\s*-->/, multilineToListItems(job.missions));
  html = html.replace(/<!--\s*PROFILE_LIST\s*-->/, multilineToListItems(job.profile));
  html = html.replace(/<!--\s*KEYPOINTS_LIST\s*-->/, multilineToListItems(job.keyPoints));
  html = html.replace(/<!--\s*WHYJOIN_LIST\s*-->/, multilineToListItems(job.whyJoin));

  // 3. Autres offres.
  const otherCardsHtml = others.length > 0
    ? others.map(buildOtherOfferCard).join('\n')
    : '      <p style="grid-column:1/-1;text-align:center;color:var(--gray-500)">Aucune autre offre disponible pour le moment.</p>';
  html = html.replace(/<!--\s*OTHER_OFFERS\s*-->/, otherCardsHtml);

  // 4. JSON-LD.
  html = html.replace(/<!--\s*JOB_JSON_LD\s*-->/, ldStr);

  // 5. Placeholders {{...}} simples (avec html-escape par défaut).
  html = applyPlaceholders(html, values);

  // Écrit le fichier.
  const outPath = path.join(OFFRES_DIR, `${job.slug}.html`);
  writeSafe(outPath, html);

  return { regenerated: true, slug: job.slug, outPath: `references/offres/${job.slug}.html` };
}

// =========================================================================
// regenerateArticleDetail : génère references/article-<slug>.html
// =========================================================================

async function regenerateArticleDetail(articleId) {
  const article = await prisma.article.findUnique({ where: { id: articleId } });
  if (!article) {
    return { regenerated: false, reason: 'article introuvable' };
  }
  if (article.status !== PublicationStatus.PUBLISHED) {
    return { regenerated: false, reason: 'article non PUBLISHED', slug: article.slug };
  }

  const template = readSafe(ARTICLE_TEMPLATE);
  if (!template) {
    return { regenerated: false, reason: '_article-template.html absent' };
  }

  // 3 articles liés (même catégorie en priorité, fallback toutes catégories).
  let related = await prisma.article.findMany({
    where: {
      id: { not: article.id },
      status: PublicationStatus.PUBLISHED,
      category: article.category,
    },
    orderBy: { publishedAt: 'desc' },
    take: 3,
  });
  if (related.length < 3) {
    const fillers = await prisma.article.findMany({
      where: {
        id: { notIn: [article.id, ...related.map((r) => r.id)] },
        status: PublicationStatus.PUBLISHED,
      },
      orderBy: { publishedAt: 'desc' },
      take: 3 - related.length,
    });
    related = [...related, ...fillers];
  }

  const breadcrumbTitle = article.title.length > 60
    ? article.title.slice(0, 57) + '…'
    : article.title;
  const ogDescription = article.excerpt.length > 200
    ? article.excerpt.slice(0, 197) + '…'
    : article.excerpt;
  const metaDescription = ogDescription.length > 160
    ? ogDescription.slice(0, 157) + '…'
    : ogDescription;

  const values = {
    title: article.title,
    slug: article.slug,
    category: article.category,
    categoryLabel: article.category,
    tagSuffix: article.tag ? ` · ${article.tag}` : '',
    excerpt: article.excerpt,
    metaDescription,
    ogDescription,
    ogImage: article.coverImage
      ? (article.coverImage.startsWith('http')
        ? article.coverImage
        : `https://authifymepay.fr${article.coverImage}`)
      : 'https://authifymepay.fr/favicon.png',
    coverImage: article.coverImage || '',
    publishedAtFR: formatDateFR(article.publishedAt),
    publishedAtIso: formatDateIso(article.publishedAt),
    readingTime: article.readingTime || 5,
    breadcrumbTitle,
  };

  // tagSuffix contient déjà " · X" — on doit le passer en RAW (pas re-escape).
  const rawKeys = new Set(['tagSuffix']);

  // JSON-LD
  const articleLd = buildArticleJsonLd(article);
  const ldStr = jsonLdToScript(articleLd);

  let html = template;

  // 1. Conditionnels
  html = processConditional(html, 'COVER_IMAGE', !!article.coverImage);
  html = processConditional(html, 'RELATED_ARTICLES', related.length > 0);

  // 2. Article content (HTML déjà sanitisé en DB) — INSERTION RAW.
  html = html.replace(/<!--\s*ARTICLE_CONTENT\s*-->/, () => article.content || '');

  // 3. Articles liés.
  const relatedHtml = related.map(buildRelatedArticleCard).join('\n');
  html = html.replace(/<!--\s*RELATED_ARTICLES\s*-->/, relatedHtml);

  // 4. JSON-LD.
  html = html.replace(/<!--\s*ARTICLE_JSON_LD\s*-->/, ldStr);

  // 5. Placeholders {{...}}
  html = applyPlaceholders(html, values, rawKeys);

  const outPath = path.join(REFERENCES_DIR, `article-${article.slug}.html`);
  writeSafe(outPath, html);

  return { regenerated: true, slug: article.slug, outPath: `references/article-${article.slug}.html` };
}

// =========================================================================
// regenerateAll : orchestre les 4 fonctions + signalement orphelins
// =========================================================================

async function regenerateAll() {
  const offresPage = await regenerateOffresPage();
  const infoPage = await regenerateInfoPage();

  // Régénère TOUTES les pages détail des jobs publiés.
  const publishedJobs = await prisma.job.findMany({
    where: {
      publicationStatus: PublicationStatus.PUBLISHED,
      status: JobStatus.OPEN,
    },
    select: { id: true, slug: true },
  });
  const offreDetails = [];
  for (const j of publishedJobs) {
    const r = await regenerateOffreDetail(j.id);
    offreDetails.push({ slug: j.slug, ...r });
  }

  // Régénère TOUTES les pages détail des articles publiés.
  const publishedArticles = await prisma.article.findMany({
    where: { status: PublicationStatus.PUBLISHED },
    select: { id: true, slug: true },
  });
  const articleDetails = [];
  for (const a of publishedArticles) {
    const r = await regenerateArticleDetail(a.id);
    articleDetails.push({ slug: a.slug, ...r });
  }

  // Signale les orphelins (fichiers existants qui ne correspondent plus à un slug DB).
  const orphans = listOrphanFiles(
    new Set(publishedJobs.map((j) => j.slug)),
    new Set(publishedArticles.map((a) => a.slug))
  );

  return {
    offresPage,
    infoPage,
    offreDetails: { regenerated: offreDetails.filter((d) => d.regenerated).length, items: offreDetails },
    articleDetails: { regenerated: articleDetails.filter((d) => d.regenerated).length, items: articleDetails },
    orphans,
  };
}

// =========================================================================
// listOrphanFiles : signale les fichiers HTML detail sans contrepartie DB
// =========================================================================

function listOrphanFiles(jobSlugs, articleSlugs) {
  const orphans = { offres: [], articles: [] };

  // offres/<slug>.html (hors _template.html)
  try {
    const files = fs.readdirSync(OFFRES_DIR).filter((f) => f.endsWith('.html') && !f.startsWith('_'));
    for (const f of files) {
      const slug = f.slice(0, -5);
      if (!jobSlugs.has(slug)) orphans.offres.push(`offres/${f}`);
    }
  } catch { /* dossier absent : skip */ }

  // article-<slug>.html (à la racine de references/)
  try {
    const files = fs.readdirSync(REFERENCES_DIR).filter((f) => f.startsWith('article-') && f.endsWith('.html'));
    for (const f of files) {
      const slug = f.slice('article-'.length, -5);
      if (!articleSlugs.has(slug)) orphans.articles.push(f);
    }
  } catch { /* skip */ }

  return orphans;
}

module.exports = {
  regenerateOffresPage,
  regenerateInfoPage,
  regenerateOffreDetail,
  regenerateArticleDetail,
  regenerateAll,
  listOrphanFiles,
  // Constantes exposées pour tests.
  REFERENCES_DIR,
  OFFRE_HTML,
  INFO_HTML,
  OFFRES_DIR,
  OFFRE_TEMPLATE,
  ARTICLE_TEMPLATE,
};
