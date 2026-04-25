// -----------------------------------------------------------------------------
// src/utils/sanitize.js
// Sanitisation HTML pour le contenu d'article saisi par l'admin.
//
// L'admin tape (ou colle) du HTML dans le dashboard. On utilise sanitize-html
// pour autoriser un sous-ensemble de balises sûres (titres, liens, images,
// listes, blockquote, table) et bloquer tout ce qui pourrait introduire
// du JavaScript (script, on*, javascript:, iframe...).
// -----------------------------------------------------------------------------

'use strict';

const sanitizeHtml = require('sanitize-html');

// Configuration : les balises et attributs autorisés dans le content.
// Volontairement permissive sur les balises de mise en forme courantes
// (h2-h6, lists, blockquote, table) et restrictive sur les sources externes.
const ARTICLE_HTML_OPTIONS = {
  allowedTags: [
    'h2', 'h3', 'h4', 'h5', 'h6',
    'p', 'br', 'hr',
    'strong', 'em', 'u', 's', 'mark', 'small', 'code', 'pre',
    'blockquote',
    'ul', 'ol', 'li',
    'a',
    'img',
    'figure', 'figcaption',
    'table', 'thead', 'tbody', 'tr', 'th', 'td',
    'div', 'span',
  ],
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
    th: ['scope', 'colspan', 'rowspan'],
    td: ['colspan', 'rowspan'],
    div: ['class'],
    span: ['class'],
    p: ['class'],
    blockquote: ['class', 'cite'],
  },
  // URL schemes autorisés sur href / src.
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: {
    img: ['http', 'https'],
  },
  // Force target="_blank" + rel="noopener" sur les liens externes.
  transformTags: {
    a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }),
  },
  // strip toute balise <script>, <style>, <iframe>, <form>, <input>, etc.
  disallowedTagsMode: 'discard',
};

function sanitizeArticleHtml(input) {
  if (!input || typeof input !== 'string') return '';
  return sanitizeHtml(input, ARTICLE_HTML_OPTIONS);
}

module.exports = { sanitizeArticleHtml, ARTICLE_HTML_OPTIONS };
