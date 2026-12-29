'use strict';
const { timingSafeEqual } = require('node:crypto');

class InputError extends Error {}
const fields = new Set(['title', 'author', 'genre', 'price', 'publishedDate', 'inStock']);
function text(value, field, max = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new InputError(field + ' must be a non-empty string of at most ' + max + ' characters');
  }
  return value.trim();
}
function positiveInteger(value, field, fallback, max) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new InputError(field + ' must be a positive integer');
  }
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n > max) throw new InputError(field + ' is too large');
  return n;
}
function escapeRegex(value) {
  return value.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
}
function parseList(query) {
  const filter = {};
  for (const field of ['author', 'genre']) {
    if (query[field] !== undefined) {
      filter[field] = { $regex: escapeRegex(text(query[field], field, 100)), $options: 'i' };
    }
  }
  const page = positiveInteger(query.page, 'page', 1, 10000);
  const limit = positiveInteger(query.limit, 'limit', 10, 100);
  return { filter, page, limit, skip: (page - 1) * limit };
}
function parseId(value) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) throw new InputError('Invalid book ID format');
  return value;
}
function parseBook(input, { partial = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new InputError('Expected a JSON object');
  const keys = Object.keys(input);
  if (keys.some(key => !fields.has(key))) throw new InputError('Unknown or unsupported field');
  if (partial && keys.length === 0) throw new InputError('Provide at least one field to update');
  if (!partial && ['title', 'author', 'price'].some(key => !Object.hasOwn(input, key))) {
    throw new InputError('Please provide title, author and price');
  }
  const output = {};
  for (const key of keys) {
    const value = input[key];
    if (['title', 'author', 'genre'].includes(key)) output[key] = text(value, key);
    if (key === 'price') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new InputError('price must be a finite non-negative number');
      output.price = value;
    }
    if (key === 'inStock') {
      if (typeof value !== 'boolean') throw new InputError('inStock must be a boolean');
      output.inStock = value;
    }
    if (key === 'publishedDate') {
      if (value === null) output.publishedDate = null;
      else {
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T.*Z)?$/.test(value)) throw new InputError('publishedDate must be an ISO date string or null');
        const parsed = new Date(value);
        if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value.slice(0, 10)) throw new InputError('Invalid publishedDate');
        output.publishedDate = parsed;
      }
    }
  }
  return output;
}
function adminAuthorized(header, token) {
  // A missing or trivially short server token always leaves mutations disabled.
  if (typeof token !== 'string' || token.length < 32 || typeof header !== 'string') return false;
  const match = /^Bearer ([^\s]+)$/.exec(header);
  if (!match) return false;
  const a = Buffer.from(match[1]);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
module.exports = { InputError, parseList, parseId, parseBook, adminAuthorized };
