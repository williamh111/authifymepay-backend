// -----------------------------------------------------------------------------
// src/controllers/staticGenerator.controller.js
// Endpoint admin POST /api/admin/regenerate-static.
//
// Body optionnel :
//   { type: 'all' | 'offres' | 'articles' | 'job' | 'article', id?: string }
//
// Par défaut : type='all'.
// -----------------------------------------------------------------------------

'use strict';

const staticGenerator = require('../services/staticGenerator.service');

async function regenerate(req, res) {
  const { type = 'all', id } = req.body || {};

  switch (type) {
    case 'all': {
      const result = await staticGenerator.regenerateAll();
      return res.status(200).json({ success: true, type, result });
    }
    case 'offres': {
      const result = await staticGenerator.regenerateOffresPage();
      return res.status(200).json({ success: true, type, result });
    }
    case 'articles': {
      const result = await staticGenerator.regenerateInfoPage();
      return res.status(200).json({ success: true, type, result });
    }
    case 'job': {
      if (!id) {
        return res.status(400).json({
          error: 'ValidationError',
          code: 'VALIDATION_ERROR',
          message: 'id requis pour type=job',
        });
      }
      const result = await staticGenerator.regenerateOffreDetail(id);
      return res.status(200).json({ success: true, type, id, result });
    }
    case 'article': {
      if (!id) {
        return res.status(400).json({
          error: 'ValidationError',
          code: 'VALIDATION_ERROR',
          message: 'id requis pour type=article',
        });
      }
      const result = await staticGenerator.regenerateArticleDetail(id);
      return res.status(200).json({ success: true, type, id, result });
    }
    default:
      return res.status(400).json({
        error: 'ValidationError',
        code: 'VALIDATION_ERROR',
        message: `type inconnu : ${type}. Valeurs : all, offres, articles, job, article.`,
      });
  }
}

module.exports = { regenerate };
