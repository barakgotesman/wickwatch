import { expect, test } from '@playwright/test';
import { resume, startGame } from './helpers';

/** A save at wave 7 where the "reach wave 5" task is already done but unclaimed. */
const SAVE = {
  version: 3,
  savedAt: 1,
  run: {
    wave: 7,
    coins: 0,
    kills: 20,
    upgrades: { flame: 0, tempo: 0, ironwork: 0 },
    watchmen: [{ kind: 'lamplighter', stars: 1 }],
    equipped: ['flareRain', null, null],
    stats: {
      killsByKind: { shambler: 12, skitter: 0, bulwark: 0, gloamMoth: 0, snuffer: 0, mourner: 0, longNight: 0 },
      skillUses: { flareRain: 2, secondWind: 0, stillfrost: 0, powderKeg: 0, emberWall: 0, dawnbreak: 0 },
      bestWave: 7,
      claimed: [],
    },
  },
};

test('tasks: finished tasks show a badge, can be claimed for coins, and stay claimed after reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((save) => {
    if (!localStorage.getItem('wickwatch.save')) localStorage.setItem('wickwatch.save', JSON.stringify(save));
  }, SAVE);
  await startGame(page);

  const open = page.getByTestId('tasks-open');
  await expect(open).toHaveAttribute('data-ready', '1'); // wave-5 is done, nothing else is
  await open.click();
  await expect(page.getByTestId('tasks-panel')).toBeVisible();
  const row = page.getByTestId('task-wave-5');
  await expect(row).toHaveAttribute('data-state', 'ready');
  await page.getByTestId('claim-wave-5').click();
  await expect(row).toHaveCount(0); // claimed tasks leave the list
  await expect(page.getByTestId('task-wave-10')).toHaveAttribute('data-state', 'open'); // the next milestone takes its place
  await expect(page.getByTestId('task-wave-20')).toHaveCount(0); // later ones stay hidden
  await page.getByTestId('tasks-close').click();
  await expect(page.getByTestId('tasks-panel')).toHaveCount(0);
  await expect(open).toHaveAttribute('data-ready', '0');
  await expect.poll(async () => Number(await page.getByTestId('coins').textContent())).toBeGreaterThanOrEqual(60);

  await resume(page);
  await page.getByTestId('tasks-open').click();
  await expect(page.getByTestId('task-wave-5')).toHaveCount(0);
  await expect(page.getByTestId('task-wave-10')).toBeVisible();
  expect(errors).toEqual([]);
});
