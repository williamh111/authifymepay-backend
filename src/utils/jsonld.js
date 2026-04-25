// -----------------------------------------------------------------------------
// src/utils/jsonld.js
// Builders JSON-LD pour le SEO :
//   - JobPosting (Google Jobs)
//   - Article (rich result Google)
//
// Retourne un objet JSON sérialisable. Le templating insérera le résultat
// dans une balise <script type="application/ld+json">…</script>.
// -----------------------------------------------------------------------------

'use strict';

const SITE_URL = 'https://authifymepay.fr';
const ORG = {
  '@type': 'Organization',
  name: 'AuthifyMe Pay',
  sameAs: SITE_URL,
};

// Mappage simple contractType libre → employmentType schema.org.
function mapEmploymentType(contractType) {
  if (!contractType) return 'FULL_TIME';
  const c = String(contractType).toLowerCase();
  if (c.includes('cdd')) return 'CONTRACTOR';
  if (c.includes('stage')) return 'INTERN';
  if (c.includes('alternance') || c.includes('apprenti')) return 'INTERN';
  if (c.includes('temps partiel') || c.includes('part-time')) return 'PART_TIME';
  if (c.includes('freelance') || c.includes('mission')) return 'CONTRACTOR';
  return 'FULL_TIME';
}

// Construit un baseSalary schema.org si min/max disponibles.
function buildBaseSalary(job) {
  if (!job.salaryMin && !job.salaryMax) return undefined;
  const value = {};
  if (job.salaryMin && job.salaryMax) {
    value.minValue = job.salaryMin;
    value.maxValue = job.salaryMax;
  } else if (job.salaryMin) {
    value.value = job.salaryMin;
  } else {
    value.value = job.salaryMax;
  }
  return {
    '@type': 'MonetaryAmount',
    currency: 'EUR',
    value: {
      '@type': 'QuantitativeValue',
      ...value,
      unitText: 'YEAR',
    },
  };
}

// JobPosting Google Jobs.
function buildJobPostingJsonLd(job) {
  const datePosted = (job.publishedAt || job.createdAt || new Date()).toISOString().slice(0, 10);
  // validThrough : 60 jours après publication (recommandation Google).
  const valid = new Date(job.publishedAt || job.createdAt || Date.now());
  valid.setDate(valid.getDate() + 60);

  const ld = {
    '@context': 'https://schema.org/',
    '@type': 'JobPosting',
    title: job.title,
    description: job.description,
    datePosted,
    validThrough: valid.toISOString().slice(0, 10),
    employmentType: mapEmploymentType(job.contractType),
    hiringOrganization: ORG,
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: job.location || 'Paris',
        addressCountry: 'FR',
      },
    },
    directApply: true,
  };

  const baseSalary = buildBaseSalary(job);
  if (baseSalary) ld.baseSalary = baseSalary;

  if (job.remoteAllowed) {
    ld.jobLocationType = 'TELECOMMUTE';
  }

  return ld;
}

// Article rich result.
function buildArticleJsonLd(article) {
  const datePublished = (article.publishedAt || article.createdAt || new Date()).toISOString();
  const dateModified = (article.updatedAt || article.publishedAt || new Date()).toISOString();
  const url = `${SITE_URL}/article-${article.slug}.html`;

  const ld = {
    '@context': 'https://schema.org/',
    '@type': 'Article',
    headline: article.title,
    description: article.excerpt,
    datePublished,
    dateModified,
    author: ORG,
    publisher: ORG,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
  };

  if (article.coverImage) {
    ld.image = article.coverImage.startsWith('http')
      ? article.coverImage
      : `${SITE_URL}${article.coverImage}`;
  }

  return ld;
}

// Sérialise pour insertion dans <script type="application/ld+json">.
// Échappe </script> au cas où le contenu en contiendrait (rare mais XSS-safe).
function jsonLdToScript(ld) {
  return JSON.stringify(ld, null, 2).replace(/<\/script/gi, '<\\/script');
}

module.exports = {
  buildJobPostingJsonLd,
  buildArticleJsonLd,
  jsonLdToScript,
  mapEmploymentType,
};
