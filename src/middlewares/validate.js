// -----------------------------------------------------------------------------
// src/middlewares/validate.js
// Middleware "usine" : renvoie un middleware Express qui valide une partie
// de la requête avec un schéma Zod.
//
// Usage :
//   router.post('/login', validate(loginSchema), controller.login)
//   router.get ('/jobs',  validate(listJobsQuery, 'query'), controller.list)
//
// En cas de succès : req[target] est remplacé par la version "parsée"
// (valeurs trim/lower/coerce par Zod) pour que le controller travaille
// sur des données propres.
//
// En cas d'échec : next(ValidationError) avec un tableau détaillé des
// champs en erreur et leur message (en français).
// -----------------------------------------------------------------------------

'use strict';

const { ValidationError } = require('../utils/errors');

function validate(schema, target = 'body') {
  return function validateMiddleware(req, res, next) {
    const result = schema.safeParse(req[target]);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.') || target,
        message: issue.message,
      }));
      return next(new ValidationError('Données invalides.', details));
    }

    // On remplace par la version normalisée (ex : email trim+lowercase,
    // coercion number/boolean pour les query params).
    //
    // En Express 5, `req.query` est un GETTER read-only — impossible
    // d'utiliser `req.query = ...`. On passe par Object.defineProperty
    // pour écraser localement sur la request (aucun effet sur les suivantes).
    if (target === 'query') {
      Object.defineProperty(req, 'query', {
        value: result.data,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    } else {
      req[target] = result.data;
    }
    return next();
  };
}

module.exports = validate;
