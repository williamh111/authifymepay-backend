// -----------------------------------------------------------------------------
// src/validation/articles.schemas.js
// Schémas Zod pour /api/articles/* (public) et /api/admin/articles/* (admin).
// -----------------------------------------------------------------------------

'use strict';

const { z } = require('zod');
const { ArticleCategory, PublicationStatus } = require('../constants/enums');

const CATEGORY_VALUES = Object.values(ArticleCategory);
const STATUS_VALUES = Object.values(PublicationStatus);

const articleFields = {
  title: z.string().trim().min(5, 'Titre trop court (5 caractères min).').max(200),
  category: z.string().refine((v) => CATEGORY_VALUES.includes(v), {
    message: `Catégorie invalide. Valeurs : ${CATEGORY_VALUES.join(', ')}.`,
  }),
  tag: z.string().trim().max(80).optional().nullable(),
  excerpt: z.string().trim().min(50, 'Extrait trop court (50 caractères min).').max(400),
  content: z.string().trim().min(100, 'Contenu trop court (100 caractères min).'),
  readingTime: z.coerce.number().int().min(1).max(60).optional(),
  coverImage: z.string().trim().max(500).optional().nullable(),
  status: z
    .string()
    .refine((v) => STATUS_VALUES.includes(v), {
      message: `status invalide. Valeurs : ${STATUS_VALUES.join(', ')}.`,
    })
    .optional(),
};

const createArticleSchema = z.object(articleFields).strict();

const updateArticleSchema = z
  .object({
    title: articleFields.title.optional(),
    category: articleFields.category.optional(),
    tag: articleFields.tag,
    excerpt: articleFields.excerpt.optional(),
    content: articleFields.content.optional(),
    readingTime: articleFields.readingTime,
    coverImage: articleFields.coverImage,
    status: articleFields.status,
  })
  .strict();

const listArticlesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  category: z
    .string()
    .refine((v) => CATEGORY_VALUES.includes(v), { message: 'category invalide.' })
    .optional(),
  status: z
    .string()
    .refine((v) => STATUS_VALUES.includes(v), { message: 'status invalide.' })
    .optional(),
});

module.exports = {
  createArticleSchema,
  updateArticleSchema,
  listArticlesQuerySchema,
};
