// -----------------------------------------------------------------------------
// src/utils/pagination.js
// Helpers de pagination standardisés pour tous les endpoints de listing.
//
// Convention :
//   - `page` commence à 1 (pas 0).
//   - `limit` plafonné (défaut 50) pour éviter les requêtes massives.
//   - Réponse uniforme : { data: [...], pagination: { page, limit, total, totalPages } }
// -----------------------------------------------------------------------------

'use strict';

const DEFAULT_LIMIT = 20;
const DEFAULT_MAX_LIMIT = 50;

// Parse les query params `page` et `limit` en valeurs sûres.
// Si les paramètres sont absents / invalides, on retombe sur les défauts.
function parsePagination(query = {}, maxLimit = DEFAULT_MAX_LIMIT) {
  let page = parseInt(query.page, 10);
  let limit = parseInt(query.limit, 10);

  if (!Number.isFinite(page) || page < 1) page = 1;
  if (!Number.isFinite(limit) || limit < 1) limit = DEFAULT_LIMIT;
  if (limit > maxLimit) limit = maxLimit;

  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function buildPaginationMeta(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}

module.exports = {
  parsePagination,
  buildPaginationMeta,
  DEFAULT_LIMIT,
  DEFAULT_MAX_LIMIT,
};
