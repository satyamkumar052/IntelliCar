import { test, expect } from '@playwright/test';

const ok = (route, data) => route.fulfill({ json: { success: true, data } });
const missing = route => route.fulfill({ status: 404, contentType: 'text/html', body: '<pre>Cannot find route</pre>' });
const car = { _id: 'car1', brand: 'Honda', model: 'City', registrationNumber: 'TEST001' };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('token', 'mock-session'));
  await page.route('**/api/auth/me', route => ok(route, { _id: 'user1', name: 'Test Driver' }));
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
