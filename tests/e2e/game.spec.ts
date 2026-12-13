import { expect, test } from '@playwright/test';

const errors: string[] = [];

test.describe('Cloudbreak main game', () => {
  test.beforeEach(async ({ page }) => {
    errors.length = 0;
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
  });

  for (const size of [
    { width: 1920, height: 1080 },
    { width: 1366, height: 768 },
  ]) {
    test(`renders at ${size.width}x${size.height} without console errors`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.goto('/?duration=8');
      await expect(page.getByTestId('game-root')).toBeVisible();
      await expect(page.getByTestId('play-button')).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test('mouse-only loop through results and callsign post', async ({ page, context }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/?duration=8');

    const boardPage = await context.newPage();
    await boardPage.goto('/?mode=leaderboard');

    await page.getByTestId('play-button').click();
    await expect(page.getByTestId('hud-layer')).toBeVisible({ timeout: 5000 });

    const canvas = page.getByTestId('game-canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const end = Date.now() + 12_000;
    while (Date.now() < end) {
      if (await page.getByTestId('results-layer').isVisible()) break;
      for (let i = 0; i < 6; i += 1) {
        const x = (box!.x + box!.width * (0.25 + Math.random() * 0.5)) | 0;
        const y = (box!.y + box!.height * (0.25 + Math.random() * 0.5)) | 0;
        await page.mouse.click(x, y);
      }
      await page.waitForTimeout(250);
    }

    await expect(page.getByTestId('results-layer')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('result-score')).not.toHaveText('');

    await page.getByTestId('callsign-input').fill('BOT');
    await page.getByTestId('submit-score').click();
    await expect(page.getByTestId('callsign-error')).toContainText('Posted');

    await expect(boardPage.getByTestId('leaderboard-body')).toContainText('BOT', {
      timeout: 5000,
    });

    expect(errors).toEqual([]);
  });
});