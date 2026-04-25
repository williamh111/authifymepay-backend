// -----------------------------------------------------------------------------
// src/controllers/articles.controller.js
// Handlers HTTP pour /api/articles/* (public) et /api/admin/articles/* (admin).
// -----------------------------------------------------------------------------

'use strict';

const articlesService = require('../services/articles.service');
const staticGenerator = require('../services/staticGenerator.service');

// --- Public --------------------------------------------------------------

async function listPublic(req, res) {
  const result = await articlesService.listPublishedArticles(req.query);
  res.status(200).json(result);
}

async function getPublicBySlug(req, res) {
  const article = await articlesService.getPublishedArticleBySlug(req.params.slug);
  res.status(200).json({ article });
}

// --- Admin ---------------------------------------------------------------

async function listAdmin(req, res) {
  const result = await articlesService.listAllArticles(req.query);
  res.status(200).json(result);
}

async function getOneAdmin(req, res) {
  const article = await articlesService.getArticleById(req.params.id);
  res.status(200).json({ article });
}

async function createAdmin(req, res) {
  const article = await articlesService.createArticle(req.body, {
    authorId: req.user.id,
  });
  // Si créé directement publié → on régénère le site.
  if (article.status === 'PUBLISHED') {
    await staticGenerator.regenerateInfoPage().catch((e) =>
      console.error('[ARTICLES] regen after create failed', e)
    );
  }
  res.status(201).json({ article });
}

async function updateAdmin(req, res) {
  const article = await articlesService.updateArticle(req.params.id, req.body);
  if (article.status === 'PUBLISHED') {
    await staticGenerator.regenerateInfoPage().catch((e) =>
      console.error('[ARTICLES] regen after update failed', e)
    );
  }
  res.status(200).json({ article });
}

async function removeAdmin(req, res) {
  await articlesService.deleteArticle(req.params.id);
  await staticGenerator.regenerateInfoPage().catch((e) =>
    console.error('[ARTICLES] regen after delete failed', e)
  );
  res.status(204).end();
}

async function publishAdmin(req, res) {
  const article = await articlesService.setArticlePublication(req.params.id, true);
  await staticGenerator.regenerateInfoPage().catch((e) =>
    console.error('[ARTICLES] regen after publish failed', e)
  );
  res.status(200).json({ article });
}

async function unpublishAdmin(req, res) {
  const article = await articlesService.setArticlePublication(req.params.id, false);
  await staticGenerator.regenerateInfoPage().catch((e) =>
    console.error('[ARTICLES] regen after unpublish failed', e)
  );
  res.status(200).json({ article });
}

async function uploadCoverAdmin(req, res) {
  const url = req.file?.publicUrl;
  if (!url) {
    return res.status(400).json({
      error: 'ValidationError',
      code: 'VALIDATION_ERROR',
      message: 'Aucune image fournie.',
    });
  }
  const article = await articlesService.setArticleCoverImage(req.params.id, url);
  res.status(200).json({ article, coverImage: url });
}

module.exports = {
  listPublic,
  getPublicBySlug,
  listAdmin,
  getOneAdmin,
  createAdmin,
  updateAdmin,
  removeAdmin,
  publishAdmin,
  unpublishAdmin,
  uploadCoverAdmin,
};
