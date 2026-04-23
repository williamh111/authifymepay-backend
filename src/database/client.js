// -----------------------------------------------------------------------------
// src/database/client.js
// Singleton Prisma Client.
//
// Pourquoi un singleton ?
//   En développement, nodemon redémarre le serveur très souvent. Sans cache,
//   chaque redémarrage créerait un nouveau PrismaClient qui conserverait sa
//   pool de connexions ouverte → saturation ("Too many database connections").
//   On stocke donc l'instance sur l'objet `globalThis` en dev, et on la
//   recrée proprement en production.
//
// Bonne pratique : tous les modules de l'API importent LE MÊME client via ce
// fichier — JAMAIS `new PrismaClient()` ailleurs dans le code.
// -----------------------------------------------------------------------------

'use strict';

// On charge dotenv ici aussi : ce module peut être importé depuis un script
// CLI (ex : prisma/seed.js) qui ne passe pas par src/server.js.
require('dotenv').config();

const { PrismaClient } = require('@prisma/client');

const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    // En dev : logs détaillés pour comprendre ce que fait Prisma.
    // En prod : uniquement les erreurs, pour ne pas polluer les logs.
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

module.exports = prisma;
