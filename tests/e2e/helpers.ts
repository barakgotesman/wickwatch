import type { Page } from '@playwright/test';

/** Open the app and press Play on the main menu, landing on the battlefield. */
export async function startGame(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('menu-play').click();
}

/** Reload the page. The URL is /play, so the battlefield comes straight back. */
export async function resume(page: Page): Promise<void> {
  await page.reload();
  await page.locator('[data-testid="battlefield"] canvas').waitFor();
}
