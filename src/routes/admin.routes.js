// -----------------------------------------------------------------------------
// src/routes/admin.routes.js
// Toutes les routes /api/admin/* — réservées au rôle ADMIN.
//
// On regroupe ici jobs, articles et regenerate-static pour simplifier
// le montage dans server.js (un seul `app.use('/api/admin', adminRoutes)`).
// -----------------------------------------------------------------------------

'use strict';

const express = require('express');

const articlesCtrl = require('../controllers/articles.controller');
const jobsCtrl = require('../controllers/jobs.controller');
const staticGenCtrl = require('../controllers/staticGenerator.controller');

const authenticate = require('../middlewares/authenticate');
const requireRole = require('../middlewares/requireRole');
const validate = require('../middlewares/validate');
const { uploadArticleCover } = require('../middlewares/upload');
const { Role } = require('../constants/enums');

const {
  createArticleSchema,
  updateArticleSchema,
  listArticlesQuerySchema,
} = require('../validation/articles.schemas');

const {
  createJobSchema,
  updateJobSchema,
  listJobsQuerySchema,
} = require('../validation/jobs.schemas');

const router = express.Router();

// Toutes les routes ci-dessous exigent ADMIN.
router.use(authenticate, requireRole(Role.ADMIN));

// -------------------- Articles --------------------
router.get('/articles', validate(listArticlesQuerySchema, 'query'), articlesCtrl.listAdmin);
router.get('/articles/:id', articlesCtrl.getOneAdmin);
router.post('/articles', validate(createArticleSchema), articlesCtrl.createAdmin);
router.patch('/articles/:id', validate(updateArticleSchema), articlesCtrl.updateAdmin);
router.delete('/articles/:id', articlesCtrl.removeAdmin);
router.post('/articles/:id/publish', articlesCtrl.publishAdmin);
router.post('/articles/:id/unpublish', articlesCtrl.unpublishAdmin);
router.post('/articles/:id/cover-image', uploadArticleCover, articlesCtrl.uploadCoverAdmin);

// -------------------- Jobs --------------------
// Note : les routes publiques GET /api/jobs et GET /api/jobs/:slug restent
// dans src/routes/jobs.routes.js. Ici on traite uniquement le CRUD admin.
router.get('/jobs', validate(listJobsQuerySchema, 'query'), jobsCtrl.listAdmin);
router.get('/jobs/:id', jobsCtrl.getOneAdmin);
router.post('/jobs', validate(createJobSchema), jobsCtrl.createAdmin);
router.patch('/jobs/:id', validate(updateJobSchema), jobsCtrl.updateAdmin);
router.delete('/jobs/:id', jobsCtrl.removeAdmin);
router.post('/jobs/:id/publish', jobsCtrl.publishAdmin);
router.post('/jobs/:id/unpublish', jobsCtrl.unpublishAdmin);

// -------------------- Régénération statique --------------------
router.post('/regenerate-static', staticGenCtrl.regenerate);

module.exports = router;
