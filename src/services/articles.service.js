// -----------------------------------------------------------------------------
// src/services/articles.service.js
// Logique métier des articles de blog.
//
// Le content est sanitisé via sanitize-html à l'entrée (create/update).
// Le slug est généré depuis le titre et garanti unique.
// -----------------------------------------------------------------------------

'use strict';

const prisma = require('../database/client');
const { NotFoundError } = require('../utils/errors');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { generateUniqueSlug } = require('../utils/slug');
const { sanitizeArticleHtml } = require('../utils/sanitize');
const { PublicationStatus } = require('../constants/enums');

// Sanitise les champs sensibles avant persistance.
function sanitizeInput(data) {
  const out = { ...data };
  if (typeof out.content === 'string') {
    out.content = sanitizeArticleHtml(out.content);
  }
  return out;
}

// --- Public --------------------------------------------------------------

async function listPublishedArticles(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const where = { status: PublicationStatus.PUBLISHED };
  if (query.category) where.category = query.category;

  const [data, total] = await Promise.all([
    prisma.article.findMany({
      where,
      skip,
      take: limit,
      orderBy: { publishedAt: 'desc' },
    }),
    prisma.article.count({ where }),
  ]);

  return { data, pagination: buildPaginationMeta(page, limit, total) };
}

async function getPublishedArticleBySlug(slug) {
  const article = await prisma.article.findUnique({ where: { slug } });
  if (!article || article.status !== PublicationStatus.PUBLISHED) {
    throw new NotFoundError('Article introuvable.');
  }
  return article;
}

// --- Admin ---------------------------------------------------------------

async function listAllArticles(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};
  if (query.category) where.category = query.category;
  if (query.status) where.status = query.status;

  const [data, total] = await Promise.all([
    prisma.article.findMany({
      where,
      skip,
      take: limit,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.article.count({ where }),
  ]);

  return { data, pagination: buildPaginationMeta(page, limit, total) };
}

async function getArticleById(id) {
  const article = await prisma.article.findUnique({ where: { id } });
  if (!article) throw new NotFoundError('Article introuvable.');
  return article;
}

async function createArticle(data, { authorId } = {}) {
  const clean = sanitizeInput(data);
  const slug = await generateUniqueSlug(prisma, 'article', clean.title);
  return prisma.article.create({
    data: {
      slug,
      title: clean.title,
      category: clean.category,
      tag: clean.tag ?? null,
      excerpt: clean.excerpt,
      content: clean.content,
      readingTime: clean.readingTime ?? 5,
      coverImage: clean.coverImage ?? null,
      status: clean.status ?? PublicationStatus.DRAFT,
      publishedAt:
        clean.status === PublicationStatus.PUBLISHED ? new Date() : null,
      authorId: authorId ?? null,
    },
  });
}

async function updateArticle(id, data) {
  const existing = await getArticleById(id);
  const clean = sanitizeInput(data);

  const update = { ...clean };

  // Si le titre change, on régénère le slug (en gardant l'ancien si update partiel sans title).
  if (clean.title && clean.title !== existing.title) {
    update.slug = await generateUniqueSlug(prisma, 'article', clean.title, id);
  }

  // Si on passe DRAFT → PUBLISHED et qu'aucun publishedAt n'existe, on l'initialise.
  if (
    clean.status === PublicationStatus.PUBLISHED &&
    existing.status !== PublicationStatus.PUBLISHED
  ) {
    update.publishedAt = new Date();
  }

  return prisma.article.update({ where: { id }, data: update });
}

async function deleteArticle(id) {
  await getArticleById(id);
  return prisma.article.delete({ where: { id } });
}

async function setArticlePublication(id, publish) {
  const existing = await getArticleById(id);
  return prisma.article.update({
    where: { id },
    data: {
      status: publish ? PublicationStatus.PUBLISHED : PublicationStatus.DRAFT,
      publishedAt: publish ? existing.publishedAt ?? new Date() : null,
    },
  });
}

async function setArticleCoverImage(id, coverImage) {
  await getArticleById(id);
  return prisma.article.update({ where: { id }, data: { coverImage } });
}

module.exports = {
  // Public
  listPublishedArticles,
  getPublishedArticleBySlug,
  // Admin
  listAllArticles,
  getArticleById,
  createArticle,
  updateArticle,
  deleteArticle,
  setArticlePublication,
  setArticleCoverImage,
};
