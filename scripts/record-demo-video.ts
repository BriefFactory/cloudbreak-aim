import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { demoLeaderboardRows } from '../src/lib/demoSeed';

const VIEWPORT = { width: 1920, height: 1080 };
const ROOT = join(import.meta.dirname, '..');
const MEDIA = join(ROOT, 'media');
const RAW_DIR = join(MEDIA, 'raw-demo');
const OUTPUT_MP4 = join(MEDIA, 'cloudbreak-demo-1080p.mp4');
const PORT = 4173;
const BASE = `http://127.0.0.1:${PORT}`;

let previewProc: ChildProcess | null = null;

async function waitMs(page: Page, ms: number): Promise<void> {
  await page.waitForTimeout(ms);
}

async function startPreview(): Promise<void> {
  execFileSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit' });
  previewProc = spawn(
    'npm',
    ['run', 'preview', '--', '--host', '127.0.0.1', `--port`, String(PORT)],
    { cwd: ROOT, stdio: 'ignore', detached: true },
  );
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return;
    } catch {
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  throw new Error('Preview server failed to start');
}

function stopPreview(): void {
  if (previewProc?.pid) {
    process.kill(-previewProc.pid, 'SIGTERM');
  }
  previewProc = null;
}

async function getCanvasBox(page: Page) {
  const box = await page.getByTestId('game-canvas').boundingBox();
  if (!box) throw new Error('Canvas bounding box missing');
  return box;
}

async function demoAimLoop(page: Page, until: number): Promise<void> {
  const box = await getCanvasBox(page);
  while (Date.now() < until) {
    if (await page.getByTestId('results-layer').isVisible()) break;
    const targets = await page.evaluate(() => {
      const fn = (
        window as unknown as {
          __cloudbreakGetTargets?: () => Array<{
            x: number;
            y: number;
            kind: string;
          }>;
        }
      ).__cloudbreakGetTargets;
      return fn ? fn() : [];
    });
    const pick =
      targets.find((t) => t.kind === 'pop' || t.kind === 'orb') ??
      targets.find((t) => t.kind === 'drone') ??
      targets.find((t) => t.kind !== 'decoy');
    if (pick) {
      const x = box.x + pick.x;
      const y = box.y + pick.y;
      await page.mouse.move(x, y, { steps: 10 });
      await page.mouse.down();
      await waitMs(page, 35);
      await page.mouse.up();
    } else {
      await page.mouse.click(box.x + box.width * 0.48, box.y + box.height * 0.5);
    }
    await waitMs(page, 70);
  }
}

async function waitForPhase(page: Page, labelPart: string, timeoutMs: number): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const text = await page.getByTestId('hud-phase').textContent();
    if (text?.includes(labelPart)) return;
    await waitMs(page, 100);
  }
}

function encodeMp4(webmPath: string, mp4Path: string): void {
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      webmPath,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '21',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-r',
      '30',
      '-an',
      mp4Path,
    ],
    { stdio: 'inherit' },
  );
}

function sampleFrames(mp4Path: string, outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      mp4Path,
      '-vf',
      'fps=1/8',
      '-vframes',
      '6',
      join(outDir, 'verify-%02d.png'),
    ],
    { stdio: 'pipe' },
  );
}

function probeVideo(mp4Path: string): { durationSec: number; sizeBytes: number } {
  const out = execFileSync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration,size',
    '-of',
    'default=noprint_wrappers=1:nokey=0',
    mp4Path,
  ]).toString();
  const duration = Number(out.match(/duration=([0-9.]+)/)?.[1] ?? '0');
  const size = Number(out.match(/size=(\d+)/)?.[1] ?? '0');
  return { durationSec: duration, sizeBytes: size };
}

async function main(): Promise<void> {
  rmSync(RAW_DIR, { recursive: true, force: true });
  mkdirSync(RAW_DIR, { recursive: true });

  const demoRows = demoLeaderboardRows().slice(0, 9);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    recordVideo: {
      dir: RAW_DIR,
      size: VIEWPORT,
    },
  });

  await context.addInitScript((seedRows) => {
    const key = new Date().toISOString().slice(0, 10);
    localStorage.setItem(
      'cloudbreak-aim:leaderboard',
      JSON.stringify({ [key]: seedRows }),
    );
    localStorage.setItem(
      'cloudbreak-aim:daily-stats',
      JSON.stringify({
        [key]: {
          dateKey: key,
          runsPlayed: 28,
          fastestReactionMs: 168,
          highestAccuracy: 91.2,
        },
      }),
    );
  }, demoRows);

  const page = await context.newPage();

  await page.goto(`${BASE}/`);
  await page.getByTestId('attract-layer').waitFor();
  await waitMs(page, 3600);

  await page.goto(`${BASE}/?duration=39&capture=1&demo=1`);
  await page.getByTestId('play-button').click();
  await page.getByTestId('hud-layer').waitFor({ timeout: 8000 });
  await waitMs(page, 4200);

  await waitForPhase(page, 'Static Flicks', 6000);
  await demoAimLoop(page, Date.now() + 10_500);

  await waitForPhase(page, 'Moving Tracking', 14_000);
  await demoAimLoop(page, Date.now() + 10_500);

  await waitForPhase(page, 'Reaction Pop', 14_000);
  await demoAimLoop(page, Date.now() + 9500);

  const endPlay = Date.now() + 16_000;
  while (Date.now() < endPlay) {
    if (await page.getByTestId('results-layer').isVisible()) break;
    await demoAimLoop(page, Date.now() + 380);
  }

  await page.getByTestId('results-layer').waitFor({ timeout: 8000 });
  await waitMs(page, 1500);

  await page.getByTestId('callsign-input').fill('CBR');
  await page.getByTestId('submit-score').click();
  await page.getByTestId('callsign-error').waitFor({ timeout: 5000 });
  const posted = await page.getByTestId('callsign-error').textContent();
  if (!posted?.includes('Posted')) {
    throw new Error(`Score post failed: ${posted ?? 'no message'}`);
  }
  await waitMs(page, 1800);

  await page.goto(`${BASE}/?mode=leaderboard`);
  await page.getByTestId('leaderboard-body').waitFor();
  await page.locator('[data-testid="leaderboard-body"]').getByText('CBR').waitFor({
    timeout: 8000,
  });
  await waitMs(page, 4200);

  const video = page.video();
  await page.close();
  await context.close();
  await browser.close();

  if (!video) throw new Error('No Playwright video attachment');
  const webmPath = await video.path();
  encodeMp4(webmPath, OUTPUT_MP4);
  sampleFrames(OUTPUT_MP4, join(MEDIA, 'demo-verify-frames'));

  const meta = probeVideo(OUTPUT_MP4);
  const sizeMb = meta.sizeBytes / (1024 * 1024);
  console.log(
    JSON.stringify({
      mp4: OUTPUT_MP4,
      durationSec: Number(meta.durationSec.toFixed(2)),
      sizeMb: Number(sizeMb.toFixed(2)),
    }),
  );
}

await startPreview();
try {
  await main();
} finally {
  stopPreview();
}
