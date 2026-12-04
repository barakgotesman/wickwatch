import type { Page } from '@playwright/test';

/** Open the app and press Play on the main menu, landing on the battlefield. */
export async function startGame(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('menu-play').click();
}

/** After a reload the menu shows again: press Play once more. */
export async function resume(page: Page): Promise<void> {
  await page.reload();
  await page.getByTestId('menu-play').click();
}
