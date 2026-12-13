import { expect, test } from '@playwright/test';
import { demoLeaderboardRows } from '../../src/lib/demoSeed';

test.describe('media captures', () => {
  test('capture booth screenshots', async ({ page, context }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });

    await page.goto('/');
    await expect(page.getByTestId('attract-layer')).toBeVisible();
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'media/01-attract.png' });

    await page.goto('/?duration=90&capture=1');
    await page.getByTestId('play-button').click();
    await expect(page.getByTestId('hud-layer')).toBeVisible({ timeout: 6000 });

    const canvas = page.getByTestId('game-canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    await page.waitForTimeout(4200);
    const centerX = box!.x + box!.width * 0.52;
    const centerY = box!.y + box!.height * 0.54;
    await page.mouse.move(centerX, centerY);
    for (let i = 0; i < 28; i += 1) {
      await page.mouse.click(
        box!.x + box!.width * (0.32 + (i % 5) * 0.08),
        box!.y + box!.height * (0.38 + (i % 4) * 0.07),
      );
      await page.waitForTimeout(60);
    }
    await expect(page.getByTestId('hud-score')).not.toHaveText('Score 0', { timeout: 5000 });
    await page.screenshot({ path: 'media/02-gameplay.png' });

    await page.goto('/?duration=18&capture=1');
    await page.getByTestId('play-button').click();
    await expect(page.getByTestId('hud-layer')).toBeVisible({ timeout: 6000 });
    await page.waitForTimeout(4000);
    const box2 = await page.getByTestId('game-canvas').boundingBox();
    const end = Date.now() + 20_000;
    while (Date.now() < end) {
      if (await page.getByTestId('results-layer').isVisible()) break;
      for (let i = 0; i < 10; i += 1) {
        await page.mouse.click(
          box2!.x + box2!.width * (0.3 + (i % 6) * 0.07),
          box2!.y + box2!.height * (0.35 + (i % 5) * 0.06),
        );
      }
      await page.waitForTimeout(120);
    }
    await expect(page.getByTestId('results-layer')).toBeVisible({ timeout: 5000 });
    await page.evaluate(() => {
      const set = (id: string, text: string) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (el) el.textContent = text;
      };
      set('result-score', '2840');
      set('result-accuracy', '79.5%');
      set('result-rt', '214 ms');
      set('result-streak', '9');
      set('result-rank', 'Gold');
      const badge = document.querySelector('[data-testid="result-rank-badge"]');
      if (badge) {
        badge.textContent = 'Gold';
        badge.className = 'rank-badge rank-gold';
      }
    });
    await page.screenshot({ path: 'media/03-results.png' });

    const board = await context.newPage();
    await board.setViewportSize({ width: 1920, height: 1080 });
    const demoRows = demoLeaderboardRows();
    await board.addInitScript((rows) => {
      const key = new Date().toISOString().slice(0, 10);
      localStorage.setItem(
        'cloudbreak-aim:leaderboard',
        JSON.stringify({ [key]: rows }),
      );
      localStorage.setItem(
        'cloudbreak-aim:daily-stats',
        JSON.stringify({
          [key]: {
            dateKey: key,
            runsPlayed: 42,
            fastestReactionMs: 168,
            highestAccuracy: 91.2,
          },
        }),
      );
    }, demoRows);
    await board.goto('/?mode=leaderboard');
    await expect(board.getByTestId('leaderboard-body')).toContainText('NIM');
    await board.waitForTimeout(400);
    await board.screenshot({ path: 'media/04-leaderboard.png' });
  });
});