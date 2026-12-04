import { expect, test } from '@playwright/test';
import { resume, startGame } from './helpers';

/** A mid-game save: wave 6, plenty of coins, three skills equipped. */
const SAVE = {
  version: 2,
  savedAt: 1,
  run: {
    wave: 6,
    coins: 2000,
    kills: 20,
    upgrades: { flame: 1, tempo: 1, ironwork: 1 },
    watchmen: [{ kind: 'lamplighter', stars: 1 }],
    equipped: ['flareRain', 'powderKeg', 'stillfrost'],
  },
};

test('hire a watchman, fire a skill, aim a targeted skill, and keep it all after reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript((save) => {
    if (!localStorage.getItem('wickwatch.save')) localStorage.setItem('wickwatch.save', JSON.stringify(save));
  }, SAVE);
  await startGame(page);

  await page.getByTestId('watchman-bellringer').click();
  await expect(page.getByTestId('watchman-bellringer').getByRole('img', { name: 'Rank 1 of 3' })).toBeVisible();

  await page.getByTestId('skill-flareRain').click();
  await expect(page.getByTestId('skill-flareRain')).toBeDisabled();

  await page.getByTestId('skill-powderKeg').click();
  await expect(page.getByTestId('aim-overlay')).toBeVisible();
  await page.getByTestId('aim-overlay').click({ position: { x: 150, y: 200 } });
  await expect(page.getByTestId('aim-overlay')).toHaveCount(0);
  await expect(page.getByTestId('skill-powderKeg')).toBeDisabled();

  await resume(page);
  await expect(page.getByTestId('watchman-bellringer')).toHaveAttribute('data-state', 'train');
  expect(errors).toEqual([]);
});
