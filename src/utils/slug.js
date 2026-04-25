// -----------------------------------------------------------------------------
// src/utils/slug.js
// Génération de slugs URL-safe + résolution d'unicité contre Prisma.
// Utilisé par Job ET Article.
// -----------------------------------------------------------------------------

'use strict';

// Slugifie un titre :
//   "Gestionnaire Paie Senior (H/F)" → "gestionnaire-paie-senior-h-f"
function slugify(title) {
  if (!title) return '';
  return String(title)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // retire les accents
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80); // garde le slug court (URL-friendly)
}

// Garantit l'unicité du slug en suffixant -1, -2, … si nécessaire.
// `model` : nom du delegate Prisma ('job' | 'article').
// `excludeId` : id de la ressource en cours d'update (pour éviter le conflit avec elle-même).
async function generateUniqueSlug(prisma, model, title, excludeId = null) {
  const base = slugify(title);
  if (!base) {
    // fallback : timestamp si le titre ne produit aucun caractère valide
    return `item-${Date.now()}`;
  }
  let slug = base;
  let counter = 1;
  // Limite raisonnable pour éviter une boucle infinie improbable.
  while (counter < 1000) {
    const existing = await prisma[model].findUnique({ where: { slug } });
    if (!existing || existing.id === excludeId) return slug;
    slug = `${base}-${counter}`;
    counter += 1;
  }
  // Sécurité ultime
  return `${base}-${Date.now()}`;
}

module.exports = { slugify, generateUniqueSlug };
