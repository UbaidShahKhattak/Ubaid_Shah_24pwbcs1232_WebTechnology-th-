'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseList, parseId, parseBook, adminAuthorized, InputError } = require('./validation');
const createBookRouter = require('./books');

const book = { title: 'Example Book', author: 'Example Author', price: 7.5 };
const id = '0123456789abcdef01234567';
const token = 'synthetic-test-token-not-for-production-1234';

test('strict pagination and literal search', () => {
  assert.deepEqual(parseList({ author: 'a.*', page: '2', limit: '10' }),
    { filter: { author: { $regex: 'a\\.\\*', $options: 'i' } }, page: 2, limit: 10, skip: 10 });
  for (const query of [{ page: '0' }, { limit: '101' }, { page: '2x' }, { genre: ['x'] }, { author: { $gt: '' } }]) {
    assert.throws(() => parseList(query), InputError);
  }
});
test('valid book and ID; rejects unsafe fields and invalid types', () => {
  assert.deepEqual(parseBook(book), book);
  assert.equal(parseId(id), id);
  assert.throws(() => parseId('not-id'), InputError);
  for (const input of [{ ...book, price: -1 }, { ...book, price: '1' }, { ...book, $set: { price: 1 } }, { ...book, title: ' ' }, { ...book, inStock: 'false' }, { ...book, publishedDate: '2026-02-30' }]) {
    assert.throws(() => parseBook(input), InputError);
  }
  assert.throws(() => parseBook({}, { partial: true }), InputError);
  assert.deepEqual(parseBook({ inStock: false }, { partial: true }), { inStock: false });
});
test('administrator token fails closed unless configured and matched', () => {
  assert.equal(adminAuthorized('Bearer ' + token, undefined), false);
  assert.equal(adminAuthorized('Bearer short', 'short'), false);
  assert.equal(adminAuthorized('Bearer wrong', token), false);
  assert.equal(adminAuthorized('Bearer ' + token, token), true);
});

function mockApp({ configuredToken, connect = async () => {}, Book = {} } = {}) {
  const routes = new Map();
  const router = {};
  for (const method of ['get', 'post', 'put', 'delete']) router[method] = (path, ...handlers) => routes.set(method + ' ' + path, handlers);
  createBookRouter({ express: { Router: () => router }, Book, connect, getAdminToken: () => configuredToken });
  return async (route, req = {}) => {
    const handlers = routes.get(route);
    const result = { status: 200 };
    const res = { status: code => { result.status = code; return res; }, json: payload => { result.payload = payload; return res; } };
    const request = { query: {}, params: {}, body: {}, get: () => undefined, ...req };
    async function invoke(i) {
      let next;
      await handlers[i](request, res, () => { next = invoke(i + 1); });
      if (next) await next;
    }
    await invoke(0);
    return result;
  };
}
test('all mutation routes refuse requests before database connection when disabled', async () => {
  let calls = 0;
  const app = mockApp({ connect: async () => { calls++; } });
  for (const route of ['post /', 'put /:id', 'delete /:id']) {
    assert.equal((await app(route, { body: book, params: { id } })).status, 403);
  }
  assert.equal(calls, 0);
});
test('public reads validate before DB; DB failure never reveals raw message', async () => {
  let calls = 0;
  const app = mockApp({ connect: async () => { calls++; const e = new Error('synthetic internal details'); e.code = 'DB_UNAVAILABLE'; throw e; } });
  assert.equal((await app('get /', { query: { limit: '101' } })).status, 400);
  assert.equal(calls, 0);
  const response = await app('get /');
  assert.equal(response.status, 503);
  assert.equal(response.payload.message, 'Database unavailable');
});
test('authorized update uses only validated fields and a $set update', async () => {
  let update;
  const app = mockApp({ configuredToken: token, Book: { findByIdAndUpdate: async (...args) => { update = args; return { ...book, price: 8 }; } } });
  const auth = () => 'Bearer ' + token;
  assert.equal((await app('put /:id', { get: auth, params: { id }, body: { $set: { price: 8 } } })).status, 400);
  assert.equal(update, undefined);
  assert.equal((await app('put /:id', { get: auth, params: { id }, body: { price: 8 } })).status, 200);
  assert.deepEqual(update, [id, { $set: { price: 8 } }, { new: true, runValidators: true }]);
});
