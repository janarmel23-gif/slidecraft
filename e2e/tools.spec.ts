import { expect, test } from '@playwright/test';

test('sidebar opens Statistical and keeps it loaded', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Statistical' }).click();
  const app = page.frameLocator('iframe[title="Statistical"]');
  await expect(app.locator('#root > *').first()).toBeVisible();
  await expect(app.getByText('cannot be shown inside another page')).toHaveCount(0);

  // Going elsewhere and back must not reload it.
  const handle = await page.locator('iframe[title="Statistical"]').elementHandle();
  const frame = (await handle!.contentFrame())!;
  await frame.evaluate(() => document.body.setAttribute('data-kept', 'yes'));
  await nav.getByRole('link', { name: 'All tools' }).click();
  await expect(page.locator('iframe[title="Statistical"]')).toBeHidden();
  await nav.getByRole('link', { name: 'Statistical' }).click();
  await expect(app.locator('body[data-kept="yes"]')).toBeVisible();
});

test('Statistical keeps other caches of the website', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => caches.open('transformers-cache'));
  await page.goto('/#/statistical');
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistrations()).some((r) => r.active?.state === 'activated'));
  expect(await page.evaluate(() => caches.has('transformers-cache'))).toBe(true);
});

test('All tools: search, open a design type, add and remove a project', async ({ page }) => {
  await page.goto('/#/tools');
  await expect(page.getByRole('heading', { name: 'All the tools you want are here' })).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Search tools' });
  await search.fill('mswd');
  await expect(page.locator('.tool-card')).toHaveCount(1);
  await expect(page.locator('.tool-card')).toContainText('Statistical');
  await search.fill('poster');
  await page.locator('.tool-card', { hasText: 'Print' }).click();
  await expect(page.getByRole('tablist', { name: 'Create a design' }).getByRole('tab', { name: 'Print' })).toHaveAttribute('aria-selected', 'true');

  await page.goto('/#/tools');
  await page.locator('.tool-add').click();
  const dialog = page.getByRole('dialog', { name: 'Add a project' });
  await dialog.getByLabel('Name').fill('My portfolio');
  await dialog.getByLabel('Web address').fill('D:\\Portfolio');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText(/can't open folders/)).toBeVisible();
  await dialog.getByLabel('Web address').fill('portfolio.example.com');
  await dialog.getByRole('button', { name: 'Save' }).click();
  const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'My portfolio' });
  await expect(link).toHaveAttribute('href', 'https://portfolio.example.com/');
  await page.reload();
  await expect(link).toBeVisible();
  page.on('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Remove My portfolio' }).click();
  await expect(link).toHaveCount(0);
});

test('the editor fills the screen without the sidebar', async ({ page }) => {
  await page.goto('/');
  await page.locator('.size-card', { hasText: 'Widescreen' }).click();
  await expect(page.locator('.editor')).toBeVisible();
  await expect(page.locator('.sidebar')).toHaveCount(0);
});
