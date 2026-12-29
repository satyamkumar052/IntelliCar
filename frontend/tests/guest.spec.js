import { test, expect } from '@playwright/test';

async function navigate(page, name) {
  const menu = page.getByRole('button', { name: 'Open menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
}

test('explore the tools without an account or a backend connection', async ({ page }, info) => {
  const unexpected = [];
  page.on('pageerror', error => unexpected.push(error.message));
  page.on('websocket', socket => unexpected.push(socket.url()));
  page.on('request', request => {
    if (/\/(api|socket\.io)\//.test(request.url())) unexpected.push(request.url());
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Explore as guest' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('complementary', { name: 'Guest mode' })).toBeVisible();
  await expect(page.getByText('Honda City · DEMO-001')).toBeVisible();
  await page.screenshot({ path: info.outputPath('guest.png'), animations: 'disabled' });
  await page.getByRole('button', { name: 'Resolve' }).first().click();
  await expect(page.getByRole('button', { name: 'Resolve' })).toHaveCount(1);

  await navigate(page, 'AI match');
  await page.getByRole('button', { name: 'Generate Matches' }).click();
  await expect(page.getByText(/Matched on this device/)).toBeVisible();
  await expect(page.locator('.result-card')).toHaveCount(5);
  await navigate(page, 'Locator');
  await page.getByLabel('PIN code or area in India').fill('Pune');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('link', { name: 'Search Google Maps' })).toHaveAttribute('href', /Pune/);
  await navigate(page, 'Chat');
  await expect(page.getByLabel('Your question')).toBeInViewport({ ratio: 1 });
  await page.getByLabel('Your question').fill('insurance');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText(/Open Documents/)).toBeVisible();
  await navigate(page, 'Forum');
  await expect(page.getByRole('button', { name: 'New Discussion' })).toHaveCount(0);
  await page.getByRole('heading', { name: 'Choosing a first car' }).click();
  await expect(page.getByText('Replies (1)')).toBeVisible();
  await expect(page.getByLabel('Your reply')).toHaveCount(0);
  await navigate(page, 'Dashboard');
  await expect(page.getByRole('button', { name: 'Resolve' })).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Resolve' })).toHaveCount(2);
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  expect(unexpected).toEqual([]);
});

test('sample edits stay in the current visit and update related pages', async ({ page }) => {
  const requests = [];
  page.on('request', request => {
    if (['fetch', 'xhr'].includes(request.resourceType())) requests.push(request.url());
  });
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Add vehicle' }).first().click();
  await page.getByLabel('Brand').fill('Test');
  await page.getByLabel('Model').fill('Car');
  await page.getByLabel('Year').fill('2022');
  await page.getByLabel('Registration number').fill('TEST-123');
  await page.getByRole('button', { name: 'Save vehicle' }).click();
  await expect(page.getByText('Test Car')).toBeVisible();
  await navigate(page, 'Documents');
  await expect(page.locator('input[type=file]')).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Vehicle', exact: true }).selectOption({ label: 'Test Car (TEST-123)' });
  await page.getByRole('button', { name: 'Add sample document' }).click();
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('TEST-123');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Remind me' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Update reminder' })).toBeVisible();
  await navigate(page, 'Dashboard');
  await expect(page.getByText('Test Car · TEST-123')).toBeVisible();
  await navigate(page, 'Payments');
  await page.getByRole('button', { name: 'Add Payment', exact: true }).click();
  await page.getByLabel('Amount', { exact: true }).fill('850.25');
  await page.getByLabel('Vehicle', { exact: true }).selectOption({ label: 'Test Car (TEST-123)' });
  await page.getByRole('dialog').getByRole('button', { name: 'Add Payment' }).click();
  await expect(page.locator('.pay-row')).toHaveCount(3);
  await expect(page.getByText('₹14,550.25', { exact: true })).toBeVisible();
  await navigate(page, 'My cars');
  await page.getByRole('button', { name: 'Remove TEST-123' }).click();
  await page.getByRole('button', { name: 'Delete Permanently' }).click();
  await expect(page.getByText('Test Car')).toHaveCount(0);
  await navigate(page, 'Dashboard');
  await expect(page.getByRole('button', { name: 'Resolve' })).toHaveCount(2);
  expect(requests).toEqual([]);
});

test('account settings and real forum threads require login, with a guest option', async ({ page }) => {
  for (const path of ['/profile', '/forum/507f1f77bcf86cd799439011']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole('link', { name: 'Explore as guest' }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  }
});
