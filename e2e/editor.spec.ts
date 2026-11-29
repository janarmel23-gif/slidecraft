import { expect, test, type Page } from '@playwright/test';

/** Open a left-panel tab (the rail buttons toggle, and Elements starts open). */
async function openPanel(page: Page, name: string) {
  const btn = page.locator('.rail').getByRole('button', { name, exact: true });
  if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
}

/** Create a deck from the generator (works offline) and wait for the editor. */
async function newGeneratedDeck(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Generate a presentation' }).first().click();
  await page.locator('.preview-side').getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(page.locator('.editor')).toBeVisible();
  await expect(page.locator('.slide-frame')).toBeVisible();
}

test('dashboard opens a blank presentation in the editor', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /What will you design today/i })).toBeVisible();
  await page.locator('.size-card', { hasText: 'Widescreen' }).click();
  await expect(page.locator('.editor')).toBeVisible();
  await expect(page.getByText(/Slide 1 of 1/)).toBeVisible();
});

test('add a shape, undo and redo it', async ({ page }) => {
  await page.goto('/');
  await page.locator('.size-card', { hasText: 'Widescreen' }).click();
  await openPanel(page, 'Elements');
  const shapes = page.locator('.slide-frame .sc-shape');
  const before = await shapes.count();
  await page.getByRole('button', { name: 'Star 5' }).click();
  await expect(shapes).toHaveCount(before + 1);
  await page.getByRole('button', { name: 'Undo (Ctrl+Z)' }).click();
  await expect(shapes).toHaveCount(before);
  await page.getByRole('button', { name: 'Redo (Ctrl+Y)' }).click();
  await expect(shapes).toHaveCount(before + 1);
});

test('generated deck plays as a slide show', async ({ page }) => {
  await newGeneratedDeck(page);
  await page.getByRole('button', { name: 'Present', exact: true }).click();
  const show = page.locator('.show');
  await expect(show).toBeVisible();
  await expect(show).toContainText('1 /');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(show).not.toContainText(/^1 \//);
  await page.keyboard.press('Escape');
  await expect(show).toBeHidden();
});

test('classroom spinner picks a name in the slide show without advancing', async ({ page }) => {
  await newGeneratedDeck(page);
  await openPanel(page, 'Class');
  await page.getByRole('button', { name: 'Add spinner to slide' }).click();
  await expect(page.locator('.slide-frame .wg-spinner')).toBeVisible();
  await page.getByRole('button', { name: 'Present', exact: true }).click();
  const show = page.locator('.show');
  const counter = show.locator('.show-controls');
  const slideNo = async () => (await counter.innerText()).match(/\d+\s*\/\s*\d+/)?.[0];
  const before = await slideNo();
  await show.locator('.wg-spin-btn').click();
  await expect(show.locator('.wg-winner')).toBeVisible({ timeout: 8000 });
  expect(await slideNo()).toBe(before);
});

test('outline view edits slide text', async ({ page }) => {
  await newGeneratedDeck(page);
  await page.getByRole('button', { name: 'Outline view' }).click();
  const title = page.getByRole('textbox', { name: 'Slide 2 title' });
  await title.fill('Our learning goals');
  await page.getByRole('button', { name: 'Normal view' }).click();
  await expect(page.locator('.strip .sc-thumb').nth(1)).toContainText('Our learning goals');
});

test('slide master changes appear on every slide', async ({ page }) => {
  await newGeneratedDeck(page);
  await page.getByRole('button', { name: 'Slide Master' }).click();
  await expect(page.locator('.master-banner')).toBeVisible();
  await openPanel(page, 'Elements');
  await page.getByRole('button', { name: 'Star 5' }).click();
  await page.getByRole('button', { name: 'Close Master view' }).click();
  const thumbs = page.locator('.strip .sc-thumb');
  const n = await thumbs.count();
  await expect(page.locator('.strip .sc-thumb .sc-decor .sc-shape')).toHaveCount(n);
});

test('comments: add, reply and resolve', async ({ page }) => {
  await newGeneratedDeck(page);
  await page.locator('.bottombar').getByRole('button', { name: /Comments/ }).click();
  await page.getByRole('textbox', { name: 'New comment' }).fill('Make the title bigger');
  await page.locator('.comment-new').getByRole('button', { name: 'Comment' }).click();
  await expect(page.locator('.comment')).toContainText('Make the title bigger');
  await page.getByRole('textbox', { name: 'Reply' }).fill('Done');
  await page.getByRole('button', { name: 'Reply' }).click();
  await expect(page.locator('.comment .reply')).toContainText('Done');
  await page.getByRole('button', { name: 'Resolve' }).click();
  await expect(page.locator('.comment')).toHaveCount(0);
});

test('downloads a PDF and a web page', async ({ page }) => {
  await newGeneratedDeck(page);
  for (const [item, ext] of [['PDF (.pdf)', '.pdf'], ['Web page (.html)', '.html']] as const) {
    await page.getByRole('button', { name: /Download/ }).first().click();
    await page.getByRole('menuitem', { name: new RegExp(item.replace(/[()]/g, '\\$&')) }).click();
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 45_000 }), page.locator('.export-dialog').getByRole('button', { name: 'Download' }).click()]);
    expect(download.suggestedFilename()).toMatch(new RegExp(`${ext.replace('.', '\\.')}$`));
  }
});
