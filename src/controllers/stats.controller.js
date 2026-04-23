// -----------------------------------------------------------------------------
// src/controllers/stats.controller.js
// Controllers pour les agrégations /api/stats/*
// -----------------------------------------------------------------------------

'use strict';

const statsService = require('../services/stats.service');

// GET /api/stats/dashboard
async function dashboard(req, res) {
  const stats = await statsService.getDashboardStats();
  res.status(200).json(stats);
}

module.exports = { dashboard };
