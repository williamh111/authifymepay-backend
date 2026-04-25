// -----------------------------------------------------------------------------
// src/routes/articles.routes.js
// Routes /api/articles/* (public) — listing et détail des articles publiés.
// -----------------------------------------------------------------------------

'use strict';

const express = require('express');

const ctrl = require('../controllers/articles.controller');
const validate = require('../middlewares/validate');
const { listArticlesQuerySchema } = require('../validation/articles.schemas');

const router = express.Router();

// Listing public — uniquement les articles PUBLISHED.
router.get('/', validate(listArticlesQuerySchema, 'query'), ctrl.listPublic);

// Détail par slug — 404 si l'article n'est pas PUBLISHED.
router.get('/:slug', ctrl.getPublicBySlug);

module.exports = router;
