import { expect, test } from '@playwright/test';
import { resume, startGame } from './helpers';

test('first run: canvas renders, first coins arrive, first upgrade persists across reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await startGame(page);
  await expect(page.locator('[data-testid="battlefield"] canvas')).toHaveCount(1);

  // Hook: first kill within 5s of game time (the generous timeout covers software-rendered CI browsers).
  const coins = page.getByTestId('coins');
  await expect.poll(async () => Number(await coins.textContent()), { timeout: 15000 }).toBeGreaterThan(0);

  // Hook: first upgrade within 20s. The Flame button enables when affordable.
  const flame = page.getByTestId('upgrade-flame');
  await expect(flame).toBeEnabled({ timeout: 20_000 });
  await flame.click();
  await expect(flame).toHaveAttribute('data-level', '1');

  await resume(page);
  await expect(page.getByTestId('upgrade-flame')).toHaveAttribute('data-level', '1');
  await expect(page.locator('[data-testid="battlefield"] canvas')).toHaveCount(1);

  expect(errors).toEqual([]);
});

test('a corrupt save shows a readable message and is not wiped', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wickwatch.save', '{broken'));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('could not be read');
  expect(await page.evaluate(() => localStorage.getItem('wickwatch.save.corrupt'))).toBe('{broken');
});

test('sound can be muted and the choice survives a reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startGame(page);
  const mute = page.getByTestId('mute');
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await resume(page);
  await expect(page.getByTestId('mute')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});
