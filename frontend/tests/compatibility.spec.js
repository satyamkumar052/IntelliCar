import { test, expect } from '@playwright/test';
import { Buffer } from 'node:buffer';

const ok = (route, data) => route.fulfill({ json: { success: true, data } });
const missing = route => route.fulfill({ status: 404, contentType: 'text/html', body: '<pre>Cannot find route</pre>' });
const car = { _id: 'car1', brand: 'Honda', model: 'City', registrationNumber: 'TEST001' };
const image = {
  contentType: 'image/png',
  body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yKukAAAAASUVORK5CYII=', 'base64'),
};

async function openViewer(page, fileUrl) {
  await page.route('**/api/cars', route => ok(route, [car]));
  await page.route('**/api/reminders', route => ok(route, []));
  await page.route('**/api/documents/car1', route => ok(route, [{ _id: 'doc1', docType: 'Other', fileUrl }]));
  await page.goto('/documents');
  await page.getByRole('button', { name: 'View', exact: true }).click();
  return page.getByRole('dialog');
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('token', 'mock-session'));
  await page.route('**/api/auth/me', route => ok(route, { _id: 'user1', name: 'Test Driver' }));
});

test('View opens an older upload when the authenticated route is missing', async ({ page }) => {
  await page.route('**/api/documents/doc1/file', missing);
  await page.route('/uploads/file-123.png', route => route.fulfill(image));
  const dialog = await openViewer(page, '/uploads/file-123.png');
  await expect(dialog.getByRole('img')).toHaveJSProperty('naturalWidth', 1);
  await expect(dialog.getByRole('link', { name: 'Download' })).toHaveAttribute('download', 'Other.png');
});

test('View never falls back on denial or follows an external file URL', async ({ page }) => {
  let fallback = 0;
  await page.route('**/uploads/**', route => { fallback++; return route.fulfill(image); });
  await page.route('**/api/documents/doc1/file', route => route.fulfill({ status: 403 }));
  const dialog = await openViewer(page, '/uploads/file-123.png');
  await expect(dialog.getByRole('alert')).toContainText('do not have access');
  await page.route('**/api/documents/doc1/file', route => route.fulfill({ status: 404, json: { message: 'Document not found.' } }));
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Document not found');
  await page.route('**/api/documents/doc1/file', missing);
  await openViewer(page, 'https://example.test/uploads/file-123.png');
  await expect(dialog.getByRole('alert')).toBeVisible();
  expect(fallback).toBe(0);
});

test('View explains a lost file and recovers from a bad preview response', async ({ page }) => {
  await page.route('**/api/documents/doc1/file', route => route.fulfill({ status: 410 }));
  const dialog = await openViewer(page);
  await expect(dialog.getByRole('alert')).toContainText('Upload a new copy');
  const retry = dialog.getByRole('button', { name: 'Try again' });
  await page.route('**/api/documents/doc1/file', route => route.fulfill({ contentType: 'text/html', body: 'Starting up' }));
  await retry.click();
  await expect(dialog.getByRole('alert')).toContainText('did not return an image or PDF');
  await page.route('**/api/documents/doc1/file', route => route.fulfill(image));
  await retry.click();
  await expect(dialog.getByRole('img')).toHaveJSProperty('naturalWidth', 1);
});

test('closing a slow preview clears the connection notice', async ({ page }) => {
  const pending = Promise.withResolvers();
  await page.route('**/api/documents/doc1/file', () => pending.promise);
  const dialog = await openViewer(page);
  await expect(dialog.getByText('Connecting to IntelliCar…')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('Connecting to IntelliCar…')).toHaveCount(0);
  pending.resolve();
});

test('an expired session in a blob response sends the user back to login', async ({ page }) => {
  await page.route('**/api/documents/doc1/file', route => route.fulfill({ status: 401, json: { code: 'SESSION_INVALID' } }));
  await openViewer(page, '/uploads/file-123.png');
  await expect(page).toHaveURL(/\/login$/);
});

test('dashboard reads per-car documents on older servers', async ({ page }) => {
  await page.route('**/api/cars', route => ok(route, [car, { ...car, _id: 'car2' }]));
  await page.route('**/api/reminders', route => ok(route, [
    { _id: 'rem1', title: 'Insurance renewal', car, dueDate: '2040-01-10' },
    { _id: 'rem2', title: 'Already resolved', isRead: true },
  ]));
  await page.route('**/api/documents', missing);
  await page.route('**/api/documents/car1', route => ok(route, [{ docType: 'RC', expiryDate: '2040-01-01' }]));
  await page.route('**/api/documents/car2', route => ok(route, [{ docType: 'PUC', expiryDate: '2010-01-01' }]));
  await page.goto('/dashboard');
  await expect(page.getByText('3 of 5 steps complete')).toBeVisible();
  await expect(page.getByText('Honda City · TEST001')).toBeVisible();
  await expect(page.getByText('Already resolved')).toHaveCount(0);
  await expect(page.locator('a[href="/documents"].glass-card')).toContainText('2');
  await expect(page.getByText(/^Expired/).locator('strong')).toHaveText('1');
});

test('an empty garage needs no per-car requests on older servers', async ({ page }) => {
  await page.route('**/api/cars', route => ok(route, []));
  await page.route('**/api/reminders', route => ok(route, []));
  await page.route('**/api/documents', missing);
  await page.goto('/dashboard');
  await expect(page.getByText('0 of 5 steps complete')).toBeVisible();
  await expect(page.getByText('No pending reminders')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('dashboard keeps working sections and retries a failed section', async ({ page }) => {
  let failed = true;
  let perCar = 0;
  await page.route('**/api/cars', route => ok(route, [car]));
  await page.route('**/api/reminders', route => ok(route, []));
  await page.route('**/api/documents/car1', route => { perCar++; return ok(route, []); });
  await page.route('**/api/documents', route => failed ? route.fulfill({ status: 500 }) : ok(route, []));
  await page.goto('/dashboard');
  await expect(page.getByRole('alert')).toContainText('Could not load documents');
  await expect(page.locator('a[href="/my-cars"].glass-card')).toContainText('1');
  await expect(page.locator('a[href="/documents"].glass-card')).toContainText('—');
  await expect(page.getByText('No pending reminders')).toBeVisible();
  failed = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('1 of 5 steps complete')).toBeVisible();
  expect(perCar).toBe(0);
});

test('offroad matches use the catalog when the route or AI service is down', async ({ page }) => {
  let status = 404;
  await page.route('**/api/recommend', route => status === 404 ? missing(route) : route.fulfill({ status }));
  await page.goto('/recommend');
  await page.getByRole('button', { name: /Offroad/ }).click();
  const submit = page.getByRole('button', { name: 'Generate Matches' });
  await submit.click();
  await expect(page.getByText(/Matched on this device/)).toBeVisible();
  await expect(page.locator('.result-name')).toHaveText([
    'Maruti Jimny', 'Hyundai i20', 'Hyundai Venue', 'Tata Nexon', 'Mahindra XUV300',
  ]);
  await expect(page.locator('.result-card').first()).toContainText('3 of 4');
  status = 503;
  await page.getByRole('button', { name: /Family/ }).click();
  await submit.click();
  await expect(page.locator('.result-card').first()).toContainText('4 of 4');
  status = 403;
  await submit.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('.result-card')).toHaveCount(0);
});
