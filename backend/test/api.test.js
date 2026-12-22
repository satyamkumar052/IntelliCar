import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { fixture } from '../testing/fixture.js';
import { clientOrigins } from '../app.js';
import { day, today, parseDate, statusFor } from '../utils/dates.js';
import { checkReminders } from '../jobs/reminderCron.js';
import Thread from '../models/thread.model.js';
import Document from '../models/Document.js';

let server, alice, bob;

async function request(path, session, method = 'GET', body, status = 200) {
  const headers = {};
  if (session) headers.Authorization = 'Bearer ' + session.token;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const response = await fetch(server.origin + '/api' + path, { method, headers, body });
  const result = await response.json();
  assert.equal(response.status, status, method + ' ' + path + ' ' + (result.message || result.error || ''));
  return result.data ?? result;
}

const account = name => ({ name, email: name + '@example.test', password: 'Example123' });
const register = name => request('/auth/register', null, 'POST', account(name), 201);
const addCar = number => request('/cars', alice, 'POST',
  { brand: 'Honda', model: 'City', registrationNumber: number, year: 2021 }, 201);

function upload(expiry, content = '%PDF-1.4\n%%EOF') {
  const data = new FormData();
  data.append('file', new Blob([content], { type: 'application/pdf' }), 'sample.pdf');
  data.append('docType', 'Insurance');
  if (expiry) data.append('expiryDate', expiry);
  return data;
}

before(async () => {
  server = await fixture();
  alice = await register('Alice');
  bob = await register('Bob');
});
after(async () => server?.close());

test('Render accepts only configured origins and local development retains its defaults', () => {
  const hosted = { RENDER_EXTERNAL_HOSTNAME: 'example-api.onrender.com' };
  assert.deepEqual(clientOrigins(hosted), []);
  assert.deepEqual(clientOrigins({ ...hosted, CLIENT_ORIGIN: 'https://example-web.onrender.com' }),
    ['https://example-web.onrender.com']);
  assert.deepEqual(clientOrigins({ ...hosted, CLIENT_ORIGIN: 'https://other.test/, https://site.test' }),
    ['https://other.test', 'https://site.test']);
  assert.deepEqual(clientOrigins({}), ['http://localhost:5173', 'http://127.0.0.1:5173']);
});

test('accounts, case-insensitive login and invalid sessions', async () => {
  await request('/auth/me', null, 'GET', null, 401);
  await request('/auth/me', { token: 'bad' }, 'GET', null, 401);
  await request('/auth/register', null, 'POST', account('ALICE'), 409);
  await request('/auth/register', null, 'POST', { ...account('Test'), password: '123' }, 400);
  const user = await request('/auth/login', null, 'POST', account('ALICE'));
  assert.equal(user._id, alice._id);
  assert.equal((await request('/auth/me', alice)).password, undefined);
  await request('/admin/users', alice, 'GET', null, 403);
  await request('/auth/profile', bob, 'PUT', { password: 'Changed123' }, 400);
  const changed = await request('/auth/profile', bob, 'PUT', { currentPassword: 'Example123', password: 'Changed123' });
  await request('/auth/me', bob, 'GET', null, 401);
  bob = changed;
  assert.equal((await request('/auth/me', bob)).email, 'bob@example.test');
});

test('car ownership, upload validation, authenticated retrieval and file cleanup', async () => {
  const car = await addCar('mh 01ab1234');
  assert.equal(car.registrationNumber, 'MH01AB1234');
  await request('/cars/' + car._id, bob, 'PUT', { year: 2019 }, 404);
  const edited = await request('/cars/' + car._id, alice, 'PUT', { year: 2022, user: bob._id });
  assert.equal(edited.user, alice._id);
  const path = '/documents/' + car._id;
  await request(path, bob, 'POST', upload(), 404);
  await request(path, alice, 'POST', upload(null, 'bad file'), 400);
  await request(path, alice, 'POST', upload('2024-02-31'), 400);
  const doc = await request(path, alice, 'POST', upload(), 201);
  assert.equal(doc.status, 'unknown');
  assert.equal(doc.expiryDate, null);
  assert.equal(doc.fileUrl, undefined);
  assert.equal(doc.fileData, undefined);
  const file = '/documents/' + doc._id + '/file';
  await request(file, null, 'GET', null, 401);
  await request(file, bob, 'GET', null, 404);
  const contents = await fetch(server.origin + '/api' + file, { headers: { Authorization: 'Bearer ' + alice.token } });
  assert.equal(contents.headers.get('content-type'), 'application/pdf');
  assert.equal(contents.headers.get('cache-control'), 'private, no-store');
  assert.equal(await contents.text(), '%PDF-1.4\n%%EOF');
  assert.deepEqual(await readdir(server.storage), []);
  assert.equal((await request('/documents', bob)).length, 0);
  const updated = await request('/documents/' + doc._id, alice, 'PATCH', { expiryDate: '2021-03-01' });
  assert.equal(updated.status, 'expired');
  await request('/documents/' + doc._id, alice, 'DELETE');
  await request(file, alice, 'GET', null, 404);
  assert.deepEqual(await readdir(server.storage), []);
});

test('images survive loss of local storage and stay out of document lists', async () => {
  const car = await addCar('MH03VA0011');
  const path = '/documents/' + car._id;
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yKukAAAAASUVORK5CYII=', 'base64');
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'image/png' }), 'image.png');
  form.append('docType', 'Other');
  form.append('expiryDate', '2040-03-25');
  const doc = await request(path, alice, 'POST', form, 201);
  for (const list of [path, '/documents']) {
    const [item] = await request(list, alice);
    assert.equal(item._id, doc._id);
    assert.equal(item.fileUrl, undefined);
    assert.equal(item.fileData, undefined);
  }
  assert.equal((await Document.findById(doc._id)).fileData, undefined);
  assert.deepEqual(await readdir(server.storage), []);
  const file = '/documents/' + doc._id + '/file';
  await request(file, bob, 'GET', null, 404);
  const response = await fetch(server.origin + '/api' + file, { headers: { Authorization: 'Bearer ' + alice.token } });
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
  await request('/cars/' + car._id, alice, 'DELETE');
  await request(file, alice, 'GET', null, 404);
});

test('legacy disk files remain private and a lost file is reported only to its owner', async () => {
  const car = await addCar('MH03VA0012');
  const name = 'file-1774551464000.jpg';
  const bytes = Buffer.from('ffd8ffe0ffd9', 'hex');
  await writeFile(join(server.storage, name), bytes);
  const doc = await Document.create({ user: alice._id, car: car._id, docType: 'Other', fileUrl: '/uploads/' + name });
  const file = '/documents/' + doc._id + '/file';
  assert.equal((await fetch(server.origin + '/uploads/' + name)).status, 404);
  const response = await fetch(server.origin + '/api' + file, { headers: { Authorization: 'Bearer ' + alice.token } });
  assert.equal(response.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
  await unlink(join(server.storage, name));
  await request(file, alice, 'GET', null, 410);
  await request(file, bob, 'GET', null, 404);
  await request('/cars/' + car._id, alice, 'DELETE');
});

test('date parsing, automatic reminders, rescheduling, duplicate job and cascade cleanup', async () => {
  assert.equal(parseDate('31/01/2027').toISOString().slice(0, 10), '2027-01-31');
  assert.equal(parseDate('29/02/2026'), null);
  assert.equal(statusFor(today()), 'expiring_soon');
  assert.equal(statusFor(new Date(+today() + 31 * day)), 'valid');
  const car = await addCar('MH02AB2345');
  const inDays = days => new Date(+today() + day * days).toISOString().slice(0, 10);
  const doc = await request('/documents/' + car._id, alice, 'POST', upload(inDays(7)), 201);
  const reminder = { carId: car._id, documentId: doc._id, dueDate: inDays(2) };
  await request('/reminders', bob, 'POST', reminder, 404);
  const first = await request('/reminders', alice, 'POST', reminder, 201);
  const second = await request('/reminders', alice, 'POST', { ...reminder, dueDate: inDays(0) }, 201);
  assert.equal(first._id, second._id);
  const sent = [];
  for (let i = 0; i < 2; i++) await checkReminders(today(), async message => sent.push(message));
  assert.equal(sent.length, 2);
  assert.equal((await request('/reminders', alice)).length, 2);
  await request('/reminders/' + first._id, alice, 'DELETE');
  assert.equal((await request('/reminders', alice)).length, 1);
  await request('/cars/' + car._id, alice, 'DELETE');
  assert.equal((await request('/reminders', alice)).length, 0);
  assert.deepEqual(await readdir(server.storage), []);
});

test('only completed payments count as spending', async () => {
  const car = await addCar('MH02AC1334');
  const pay = { carId: car._id, amount: '540.25', paymentType: 'Service' };
  for (const status of ['completed', 'pending', 'failed']) {
    const record = await request('/payments', alice, 'POST', { ...pay, status }, 201);
    assert.equal(record.car.brand, 'Honda');
  }
  await request('/payments', alice, 'POST', { ...pay, amount: '-1' }, 400);
  const stats = await request('/payments/stats', alice);
  assert.equal(stats.count, 3);
  assert.equal(stats.totalSpent, 540.25);
  assert.equal(stats.monthlySpent, 540.25);
  assert.equal(stats.byType.Service, 540.25);
  assert.equal((await request('/payments/stats', bob)).totalSpent, 0);
});

test('IntelliBot sends complete turns to Helium and saves only finished, visible replies', async t => {
  process.env.GENAI_API_KEY = 'test-only';
  t.after(() => { delete process.env.GENAI_API_KEY; });
  const localFetch = globalThis.fetch;
  const requests = [];
  const replies = [
    Response.json({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [
      { thought: true, text: 'Internal summary' }, { text: 'Check the ' }, { text: 'owner’s manual.' },
    ] } }] }),
    Response.json({ promptFeedback: { blockReason: 'SAFETY' } }),
    Response.json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'Partial' }] } }] }),
    Response.json({ error: { code: 429, message: 'Private provider details' } }, { status: 429 }),
  ];
  t.mock.method(globalThis, 'fetch', (url, options) => {
    if (String(url).startsWith(server.origin + '/')) return localFetch(url, options);
    requests.push({ url: String(url), headers: new Headers(options.headers), body: JSON.parse(options.body) });
    return Promise.resolve(replies.shift());
  });

  const threadId = 'long-chat';
  const messages = Array.from({ length: 12 }, (_, i) => [
    { role: 'user', content: 'Question ' + i }, { role: 'assistant', content: 'Answer ' + i },
  ]).flat();
  await Thread.create({ user: alice._id, threadId, messages });
  const body = { threadId, message: 'When should I service my car?' };
  await request('/chat', null, 'POST', body, 401);
  await request('/chat', bob, 'POST', body, 404);
  assert.equal(requests.length, 0);
  const result = await request('/chat', alice, 'POST', body);
  assert.equal(result.response, 'Check the owner’s manual.');
  const call = requests[0];
  assert.equal(call.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-helium:generateContent');
  assert.equal(call.headers.get('x-goog-api-key'), 'test-only');
  assert.equal(call.body.generationConfig.thinkingConfig.thinkingLevel, 'MINIMAL');
  assert.equal(call.body.contents.length, 23);
  assert.deepEqual(call.body.contents[0], { role: 'user', parts: [{ text: 'Question 1' }] });
  assert.deepEqual(call.body.contents.at(-2), { role: 'model', parts: [{ text: 'Answer 11' }] });
  assert.deepEqual(call.body.contents.at(-1), { role: 'user', parts: [{ text: body.message }] });

  for (const expected of [/temporarily unavailable/, /temporarily unavailable/, /request limit/]) {
    const failure = await request('/chat', alice, 'POST', body, 503);
    assert.match(failure.error, expected);
    assert.doesNotMatch(failure.error, /Private provider details|test-only/);
  }
  const { thread } = await request('/chat/' + threadId, alice);
  assert.equal(thread.messages.length, messages.length + 2);
  assert.equal(thread.messages.at(-1).content, result.response);
});

test('chat threads are private and only the forum author resolves discussions', async () => {
  await Thread.create({ user: alice._id, threadId: 'one', messages: [] });
  await request('/chat/one', null, 'GET', null, 401);
  await request('/chat/one', bob, 'GET', null, 404);
  await request('/chat/one', bob, 'POST', { threadId: 'one', message: 'Hello' }, 404);
  await request('/chat/one', alice);
  const post = await request('/forum', alice, 'POST', { title: 'Car care', content: 'When to service?' }, 201);
  const path = '/forum/' + post._id;
  await request(path + '/reply', bob, 'POST', { content: 'Check the manual.' }, 201);
  assert.equal((await request('/forum', bob))[0].replyCount, 1);
  await request(path + '/resolve', bob, 'PUT', {}, 403);
  await request(path + '/resolve', alice, 'PUT', {});
});
