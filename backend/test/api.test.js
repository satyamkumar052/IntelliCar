import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { fixture } from '../testing/fixture.js';
import { clientOrigins } from '../app.js';
import { day, today, parseDate, statusFor } from '../utils/dates.js';
import { checkReminders } from '../jobs/reminderCron.js';
import Thread from '../models/thread.model.js';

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

test('only the paired Render site is allowed by default on the hosted API', () => {
  const hosted = { RENDER_EXTERNAL_HOSTNAME: 'intellicar.onrender.com' };
  assert.deepEqual(clientOrigins(hosted), ['https://intellicarr.onrender.com']);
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
  const [name] = await readdir(server.storage);
  assert.ok(name);
  assert.equal((await fetch(server.origin + '/uploads/' + name)).status, 404);
  const file = '/documents/' + doc._id + '/file';
  await request(file, null, 'GET', null, 401);
  await request(file, bob, 'GET', null, 404);
  const contents = await fetch(server.origin + '/api' + file, { headers: { Authorization: 'Bearer ' + alice.token } });
  assert.equal(await contents.text(), '%PDF-1.4\n%%EOF');
  assert.equal((await request('/documents', bob)).length, 0);
  const updated = await request('/documents/' + doc._id, alice, 'PATCH', { expiryDate: '2021-03-01' });
  assert.equal(updated.status, 'expired');
  await request('/documents/' + doc._id, alice, 'DELETE');
  assert.deepEqual(await readdir(server.storage), []);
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
