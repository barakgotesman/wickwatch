import { expect, test } from '@playwright/test';
import { startGame } from './helpers';

test('main menu: logo, how to play, settings, and back to the menu from the game', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await expect(page.getByTestId('menu-bg')).toBeVisible();
  await expect(page.getByTestId('menu-play')).toContainText('Play');
  await expect(page.getByRole('img', { name: 'Wickwatch' })).toBeVisible();

  await page.getByTestId('menu-howto').click();
  await expect(page.getByTestId('howto')).toBeVisible();
  await expect(page.getByTestId('howto-step-6')).toBeVisible();
  await expect(page.getByTestId('howto-enemy-mourner')).toBeAttached(); // every Hollow kind is explained
  await expect(page.getByTestId('howto-enemy-longNight')).toBeAttached();
  await page.getByTestId('menu-back').click();
  await expect(page.getByTestId('main-menu')).toBeVisible();

  await page.getByTestId('menu-settings').click();
  await expect(page.getByTestId('settings')).toBeVisible();
  await page.getByTestId('settings-mute').click();
  await expect(page.getByTestId('settings-mute')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('menu-back').click();

  await page.getByTestId('menu-play').click();
  await expect(page.locator('[data-testid="battlefield"] canvas')).toHaveCount(1);
  await expect(page.getByTestId('mute')).toHaveAttribute('aria-pressed', 'true'); // setting carried into the game
  await page.getByTestId('hud-menu').click();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await expect(page.locator('[data-testid="battlefield"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('settings: erasing progress asks first, then starts a new night', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('wickwatch.save')) {
      localStorage.setItem('wickwatch.save', JSON.stringify({ version: 2, savedAt: 1, run: { wave: 8, coins: 50, kills: 30, upgrades: { flame: 2, tempo: 0, ironwork: 0 }, watchmen: [{ kind: 'lamplighter', stars: 1 }], equipped: ['flareRain', null, null] } }));
    }
  });
  await page.goto('/');
  await expect(page.getByTestId('menu-play')).toContainText('Continue');
  await page.getByTestId('menu-settings').click();
  await page.getByTestId('settings-erase').click();
  await page.getByTestId('settings-erase-cancel').click();
  await expect(page.getByTestId('settings-erase')).toBeVisible();
  await page.getByTestId('settings-erase').click();
  await page.getByTestId('settings-erase-confirm').click();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await expect(page.getByTestId('menu-play')).toContainText('Play');
  await startGame(page);
  await expect(page.getByTestId('wave')).toHaveText('1');
});

test('routing: each screen has its own URL, back works, deep links load, unknown paths go home', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('menu-howto').click();
  await expect(page).toHaveURL(/\/how-to-play$/);
  await page.goBack();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await page.getByTestId('menu-settings').click();
  await expect(page).toHaveURL(/\/settings$/);

  await page.goto('/how-to-play');
  await expect(page.getByTestId('howto')).toBeVisible();
  await page.goto('/play');
  await expect(page.locator('[data-testid="battlefield"] canvas')).toHaveCount(1);
  await page.goto('/no-such-page');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('main-menu')).toBeVisible();
});
