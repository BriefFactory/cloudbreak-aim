const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.REVIEW_PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '../dist');
const output = process.env.REVIEW_OUTPUT || 'browser-results';
const origin = 'https://cloudbreak.test';
const deadline = setTimeout(() => { console.error('Browser check deadline'); process.exit(1); }, 55000);
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml' };

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ args: ['--disable-gpu', '--in-process-gpu', '--renderer-process-limit=1'] });
  const checks = [];
  const errors = [];
  let external = 0;
  try {
    const context = await browser.newContext();
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) { external++; return route.abort(); }
      const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
      if (!file.startsWith(root + path.sep)) return route.abort();
      return route.fulfill({ path: file, contentType: types[path.extname(file)] || 'application/octet-stream' });
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(origin);
      await page.getByTestId('play-button').waitFor();
      const title = await page.locator('h1').boundingBox();
      assert.ok(title.x >= 0 && title.x + title.width <= width, `Title exceeds ${width}px`);
      await page.screenshot({ path: path.join(output, `attract-${width}.png`) });
      checks.push({ screen: 'attract', width, titleFits: true });
    }
    await page.goto(origin + '/?duration=5&capture=1');
    await page.keyboard.press('Shift+B');
    await page.getByTestId('operator-panel').waitFor();
    await page.getByTestId('kiosk-reset').uncheck();
    await page.getByTestId('operator-close').click();
    await page.getByTestId('play-button').click();
    await page.getByTestId('results-layer').waitFor({ timeout: 20000 });
    await page.getByTestId('callsign-input').fill('BOT');
    await page.getByTestId('submit-score').click();
    assert.match(await page.getByTestId('callsign-error').textContent(), /Posted/);
    assert.equal(await page.getByTestId('submit-score').isDisabled(), true);
    const count = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('cloudbreak-aim:leaderboard'))).flat().length);
    assert.equal(count, 1);
    await page.screenshot({ path: path.join(output, 'results-1440.png') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: path.join(output, 'results-390.png') });
    checks.push({ screen: 'results', posting: true, duplicateDisabled: true });

    await page.evaluate(() => {
      const day = new Date().toISOString().slice(0, 10);
      const all = JSON.parse(localStorage.getItem('cloudbreak-aim:leaderboard'));
      all[day].push({ ...all[day][0], callsign: '<img src=x onerror=alert(1)>' });
      localStorage.setItem('cloudbreak-aim:leaderboard', JSON.stringify(all));
    });
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(origin + '/?mode=leaderboard');
      await page.getByTestId('leaderboard-root').waitFor();
      assert.match(await page.getByTestId('leaderboard-body').textContent(), /BOT/);
      assert.equal(await page.locator('[data-testid="leaderboard-body"] img').count(), 0);
      assert.match(await page.getByTestId('storage-warning').textContent(), /Invalid saved/);
      await page.screenshot({ path: path.join(output, `board-${width}.png`) });
      checks.push({ screen: 'board', width, injectionExcluded: true });
    }

    await context.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Denied', 'SecurityError'); } });
    });
    await page.goto(origin + '/?duration=5');
    await page.getByTestId('play-button').click();
    await page.getByTestId('results-layer').waitFor({ timeout: 20000 });
    await page.getByTestId('callsign-input').fill('SKY');
    await page.getByTestId('submit-score').click();
    assert.match(await page.getByTestId('callsign-error').textContent(), /not saved/);
    assert.equal(await page.getByTestId('submit-score').isDisabled(), false);
    assert.equal(await page.getByTestId('storage-warning').isVisible(), true);
    checks.push({ blockedStorage: 'results remain usable; post failure shown' });
    assert.equal(external, 0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(output, 'browser.json'), JSON.stringify({ checks, external, errors }, null, 2));
  clearTimeout(deadline);
  console.log('PASS: 3 attract/board sizes, two complete games, post guard, injected row exclusion, blocked storage failure');
})().catch(error => { clearTimeout(deadline); console.error(error); process.exitCode = 1; });
