import { test, expect } from '@playwright/test';
import { Buffer } from 'node:buffer';
import process from 'node:process';

test('account, garage, document, payment and session lifecycle', async ({ page }, info) => {
  test.setTimeout(60000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const mobile = info.project.name === 'mobile';
  const email = info.project.name + '@example.test';
  const password = 'TestOnly231';
  async function navigate(name) {
    if (mobile) await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
  }
  await page.goto('/dashboard');
  await expect(page.getByText('Honda City · DEMO-001')).toBeVisible();
  await page.getByRole('link', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await page.getByLabel('Full name').fill('Test Driver');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('0 of 5 steps complete')).toBeVisible();
  await expect(page.getByText('No pending reminders')).toBeVisible();
  await page.screenshot({ path: info.outputPath('dashboard.png') });
  await navigate('My cars');
  await page.getByRole('button', { name: 'Register Vehicle' }).click();
  await page.getByLabel('Brand').fill('Honda');
  await page.getByLabel('Model').fill('City');
  await page.getByLabel('Year').fill('2023');
  await page.getByLabel('Registration number').fill(mobile ? 'MH00TEST01' : 'MH00TEST02');
  await page.getByRole('button', { name: 'Save vehicle' }).click();
  await expect(page.getByText('Honda City')).toBeVisible();
  await page.getByRole('button', { name: /Edit MH/ }).click();
  await page.getByLabel('Year').fill('2024');
  await page.getByRole('button', { name: 'Save vehicle' }).click();
  await expect(page.getByText('2024', { exact: true })).toBeVisible();
  await navigate('Documents');
  await page.locator('input[type=file]').setInputFiles({
    name: 'record.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yKukAAAAASUVORK5CYII=', 'base64'),
  });
  await page.getByRole('button', { name: 'Upload document' }).click();
  await expect(page.getByText('No date', { exact: true })).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Edit date' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Expiry date').fill('2040-03-25');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Valid', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await expect(dialog.getByRole('img')).toHaveJSProperty('naturalWidth', 1);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Remind me' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Update reminder' })).toBeVisible();
  await navigate('Dashboard');
  await page.getByRole('button', { name: 'Resolve' }).click();
  await expect(page.getByRole('button', { name: 'Resolve' })).toHaveCount(0);
  await navigate('Payments');
  await page.getByRole('button', { name: 'Add Payment', exact: true }).click();
  await page.getByLabel('Amount', { exact: true }).fill('850.25');
  await page.getByLabel('Vehicle', { exact: true }).selectOption({index:1});
  await page.locator('form').getByRole('button', { name: 'Add Payment' }).click();
  await expect(page.locator('.pay-row')).toContainText('850.25');
  await page.screenshot({ path: info.outputPath('payments.png') });

  for (const [name, heading] of [['Profile', 'Account Settings'], ['Locator', 'Service locator'],
    ['Forum', 'Community Forum'], ['AI match', 'Perfect Ride'], ['Chat', 'IntelliBot']]) {
    await navigate(name);
    await expect(page.locator('h1')).toContainText(heading);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name).toBeTruthy();
    if (name === 'Profile') {
      await page.getByLabel('Full Name').fill('Updated Driver');
      await page.getByRole('button', { name: 'Save Changes' }).click();
      await expect(page.getByRole('heading', { name: 'Updated Driver' })).toBeVisible();
    }
    if (name === 'Locator') {
      await page.getByLabel('PIN code or area in India').fill('Pune');
      await page.getByRole('button', { name: 'Search' }).click();
      await expect(page.getByRole('link', { name: 'Search Google Maps' })).toBeVisible();
      expect(await page.locator('article').count()).toBe(0);
    }
    if (name === 'Forum') {
      const title = 'Service records ' + info.project.name;
      await page.getByRole('button', { name: 'New Discussion' }).click();
      await page.getByPlaceholder(/^Title/).fill(title);
      await page.getByPlaceholder(/^Describe/).fill('Can I save a receipt?');
      await page.getByRole('button', { name: 'Post', exact: true }).click();
      await page.getByRole('heading', { name: title }).click();
      await page.getByPlaceholder(/^Write your advice/).fill('Save it under Service record.');
      await page.getByRole('button', { name: 'Post Reply' }).click();
      await expect(page.getByText('Save it under Service record.', { exact: true })).toBeVisible();
    }
    if (process.env.TEST_AI_URL && name === 'AI match') {
      const preview = await page.locator('.result-name').allTextContents();
      await page.getByRole('button', { name: 'Generate Matches' }).click();
      await expect(page.locator('.result-card')).toHaveCount(5, { timeout: 15000 });
      await expect(page.locator('.result-card').first()).toContainText('Family');
      expect((await page.locator('.result-name').allTextContents()).slice(0, 3)).toEqual(preview);
      await expect(page.getByText(/Matched on this device/)).toHaveCount(0);
      await page.screenshot({ path: info.outputPath('results.png'), animations: 'disabled' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    }
    if (process.env.TEST_AI_URL && name === 'Chat') {
      await page.getByLabel('Your question').fill('insurance');
      await page.getByRole('button', { name: 'Send' }).click();
      await expect(page.getByText(/Open Documents/)).toBeVisible();
      await page.getByLabel('Your question').fill('service center');
      await page.getByRole('button', { name: 'Send' }).click();
      await expect(page.getByText(/Open Locator/)).toBeVisible();
    }
  }
  await page.reload();
  await expect(page.locator('h1')).toContainText('IntelliBot');
  if (mobile) await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await page.goto('/documents');
  await expect(page.getByRole('complementary', { name: 'Guest mode' })).toBeVisible();
  const vehicles = page.getByRole('combobox', { name: 'Vehicle', exact: true });
  await expect(vehicles).toContainText('DEMO-001');
  await expect(vehicles).not.toContainText('MH00TEST');
  await page.getByRole('link', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('button', { name: 'Edit date' })).toBeVisible();
  await expect(vehicles).toContainText('MH00TEST');
  await expect(vehicles).not.toContainText('DEMO-001');
  await expect(page.getByRole('complementary', { name: 'Guest mode' })).toHaveCount(0);
  expect(errors).toEqual([]);
});
