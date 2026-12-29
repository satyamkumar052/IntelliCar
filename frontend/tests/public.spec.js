import { test, expect } from '@playwright/test';

test('a slow account connection shows a non-blocking notice until the server responds', async ({ page }, info) => {
  const pending = Promise.withResolvers();
  await page.route('**/api/health', async route => {
    await pending.promise;
    await route.fulfill({ json: { ready: true } });
  });
  await page.goto('/login');
  const notice = page.getByText('Connecting to IntelliCar…');
  await expect(notice).toHaveCount(0);
  await expect(notice).toBeVisible();
  await page.screenshot({ path: info.outputPath('connecting.png') });
  await page.getByLabel('Email address').fill('driver@example.test');
  pending.resolve();
  await expect(notice).toHaveCount(0);
});

test('landing page, slides, demo and navigation', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Own smarter.');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.hero img')).toHaveJSProperty('complete', true);
  await expect.poll(() => page.locator('.hero img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.screenshot({ path: testInfo.outputPath('home.png') });
  await page.getByRole('button', { name: 'Next slide' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Every car.');
  await page.getByRole('button', { name: 'Previous slide' }).click();
  await page.getByRole('button', { name: 'View demo' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Sample garage');
  await dialog.getByRole('button', { name: 'Next' }).click();
  await expect(dialog).toContainText('Document Vault');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'Features' }).click();
  await expect(page).toHaveURL(/#features$/);
  await page.getByRole('button', { name: 'View all features' }).click();
  await page.getByRole('button', { name: /Payment Tracker/ }).click();
  await dialog.getByRole('link').click();
  await expect(page).toHaveURL(/\/payments$/);
  await expect(page.locator('.pay-row')).toHaveCount(2);
  await page.getByRole('link', { name: 'Create account' }).click();
  await expect(page.getByLabel('Full name')).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('account.png') });
  await page.getByRole('link', { name: 'Explore as guest' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('narrow viewports keep actions and navigation on screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero-copy')).toBeVisible();
  for (const width of [320, 360, 768, 820, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 830 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const h = await page.locator('h1').boundingBox();
    const line = await page.locator('h1').evaluate(e => parseFloat(getComputedStyle(e).lineHeight));
    expect(h.height).toBeLessThanOrEqual(2 * line + 1);
  }
});
