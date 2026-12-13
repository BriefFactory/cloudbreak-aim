import { CloudbreakBus } from '../lib/broadcast';
import { GAME_TITLE, STUDIO_CREDIT, type RankTier } from '../lib/branding';
import { drawAttractBackdrop } from '../game/attractBackdrop';
import { rankBadgeClass } from '../lib/rankBadge';
import { createInactivityTimer } from '../lib/inactivity';
import { isCallsignAllowed, sanitizeCallsign } from '../lib/profanity';
import {
  addLeaderboardEntry,
  loadDailyStats,
  loadLeaderboard,
  loadSettings,
  recordRunStats,
  resetDailyLeaderboard,
  saveSettings,
  storageWarning,
  todayKey,
  type BoothSettings,
  type RunSummary,
} from '../lib/storage';
import { GameAudio } from '../game/audio';
import { GameEngine } from '../game/engine';
import { phaseLabel, type PhaseKind } from '../game/scoring';
import type { RunTelemetry } from '../game/telemetry';
import '../styles/global.css';

type Screen = 'attract' | 'playing' | 'results';

export function mountGameApp(root: HTMLElement): () => void {
  const bus = new CloudbreakBus();
  let settings = loadSettings();
  const audio = new GameAudio();
  audio.setMuted(settings.muted);

  let screen: Screen = 'attract';
  let engine: GameEngine | null = null;
  let lastSummary: RunSummary | null = null;
  let phaseText = 'Phase 1: Static Flicks';
  let inactivity = createInactivityTimer(20_000);
  let operatorOpen = false;
  let attractRaf = 0;
  let idleRaf = 0;
  let hudRaf = 0;

  root.innerHTML = `
    <div class="game-root" data-testid="game-root">
      <p class="storage-warning" data-testid="storage-warning" role="status" hidden></p>
      <canvas class="game-canvas" data-testid="game-canvas"></canvas>
      <div class="layer attract-panel interactive" data-testid="attract-layer">
        <div class="attract-frame">
          <p class="attract-sub studio">${STUDIO_CREDIT}</p>
          <h1 class="attract-title">${GAME_TITLE}</h1>
          <p class="attract-tagline">Mouse-only sky range. 90 seconds. Out-aim the booth.</p>
          <div class="phase-strip" data-testid="phase-strip">
            <span>01 Static Flicks</span>
            <span class="phase-dot">·</span>
            <span>02 Moving Drones</span>
            <span class="phase-dot">·</span>
            <span>03 Reaction and Decoys</span>
          </div>
          <button type="button" class="btn-play" data-testid="play-button">PLAY</button>
          <button type="button" class="btn-secondary" data-testid="leaderboard-launch">Open Leaderboard Window</button>
        </div>
      </div>
      <header class="top-bar hidden" data-testid="hud-layer">
        <div class="top-bar-glass">
          <div class="hud-pills">
            <span class="hud-pill" data-testid="hud-time">Time 90</span>
            <span class="hud-pill" data-testid="hud-phase">${phaseText}</span>
            <span class="hud-pill" data-testid="hud-score">Score 0</span>
            <span class="hud-pill hud-pill-accent" data-testid="hud-combo">Combo x1</span>
          </div>
          <div class="hud-controls">
            <button type="button" data-testid="toggle-mute">${settings.muted ? 'Unmute' : 'Mute'}</button>
            <button type="button" data-testid="toggle-shake">${settings.screenShake ? 'Shake On' : 'Shake Off'}</button>
          </div>
        </div>
      </header>
      <div class="layer results-card hidden" data-testid="results-layer">
        <div class="results-inner">
          <p class="attract-sub studio">${STUDIO_CREDIT}</p>
          <div class="results-header">
            <div>
              <h2 class="results-title">Run Complete</h2>
              <p class="results-sub">Post your tag to the daily board</p>
            </div>
            <div class="rank-badge rank-bronze" data-testid="result-rank-badge">Bronze</div>
          </div>
          <dl class="results-grid" data-testid="results-grid"></dl>
          <div class="callsign-row">
            <input class="callsign-input" data-testid="callsign-input" maxlength="3" placeholder="TAG" aria-label="3 letter callsign" />
            <button type="button" data-testid="submit-score">Post</button>
          </div>
          <p data-testid="callsign-error" style="color:#D94F4F;font-size:0.85rem;min-height:1.2rem;margin:0.35rem 0 0;"></p>
          <button type="button" class="btn-play" data-testid="play-again" style="width:100%;margin-top:0.75rem;padding:0.75rem;">Play Again</button>
          <p data-testid="reset-countdown" style="font-family:DM Mono,monospace;font-size:0.8rem;opacity:0.75;margin:0.75rem 0 0;text-align:center;"></p>
        </div>
      </div>
      <div class="toolbar" data-testid="attract-toolbar">
        <button type="button" data-testid="toggle-mute-attract">${settings.muted ? 'Unmute' : 'Mute'}</button>
        <button type="button" data-testid="toggle-shake-attract">${settings.screenShake ? 'Shake On' : 'Shake Off'}</button>
      </div>
      <div class="operator-panel hidden" data-testid="operator-panel">
        <h2>Booth Operator</h2>
        <label><span>Booth Express (60s)</span><input type="checkbox" data-testid="booth-express" ${settings.boothExpress ? 'checked' : ''} /></label>
        <label><span>Kiosk auto-reset</span><input type="checkbox" data-testid="kiosk-reset" ${settings.kioskAutoReset ? 'checked' : ''} /></label>
        <div class="operator-actions">
          <button type="button" data-testid="reset-daily">Reset daily scores</button>
          <button type="button" data-testid="operator-leaderboard">Leaderboard window</button>
          <button type="button" data-testid="operator-close">Close</button>
        </div>
      </div>
    </div>
  `;

  const canvas = root.querySelector<HTMLCanvasElement>('[data-testid="game-canvas"]')!;
  const attractLayer = root.querySelector('[data-testid="attract-layer"]')!;
  const hudLayer = root.querySelector('[data-testid="hud-layer"]')!;
  const resultsLayer = root.querySelector('[data-testid="results-layer"]')!;
  const resultsGrid = root.querySelector('[data-testid="results-grid"]')!;
  const resetCountdownEl = root.querySelector('[data-testid="reset-countdown"]')!;
  const callsignInput = root.querySelector<HTMLInputElement>('[data-testid="callsign-input"]')!;
  const callsignError = root.querySelector('[data-testid="callsign-error"]')!;
  const operatorPanel = root.querySelector('[data-testid="operator-panel"]')!;
  const attractToolbar = root.querySelector('[data-testid="attract-toolbar"]')!;
  const submitScore = root.querySelector<HTMLButtonElement>('[data-testid="submit-score"]')!;
  const warningEl = root.querySelector<HTMLElement>('[data-testid="storage-warning"]')!;
  const showStorageWarning = (): void => {
    warningEl.textContent = storageWarning();
    warningEl.hidden = !storageWarning();
  };
  window.addEventListener('cloudbreak-storage-warning', showStorageWarning);
  showStorageWarning();

  const syncAudioShakeButtons = (): void => {
    const muteLabel = settings.muted ? 'Unmute' : 'Mute';
    const shakeLabel = settings.screenShake ? 'Shake On' : 'Shake Off';
    for (const sel of [
      '[data-testid="toggle-mute"]',
      '[data-testid="toggle-mute-attract"]',
    ]) {
      const el = root.querySelector(sel);
      if (el) el.textContent = muteLabel;
    }
    for (const sel of [
      '[data-testid="toggle-shake"]',
      '[data-testid="toggle-shake-attract"]',
    ]) {
      const el = root.querySelector(sel);
      if (el) el.textContent = shakeLabel;
    }
  };

  const publishBoard = (): void => {
    const entries = loadLeaderboard();
    const stats = loadDailyStats();
    bus.publish({ type: 'leaderboard', entries, stats });
  };

  const openLeaderboard = (): void => {
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'leaderboard');
    window.open(url.toString(), 'cloudbreak-aim-leaderboard', 'noopener,noreferrer');
  };

  const setScreen = (next: Screen): void => {
    screen = next;
    attractLayer.classList.toggle('hidden', next !== 'attract');
    hudLayer.classList.toggle('hidden', next !== 'playing');
    resultsLayer.classList.toggle('hidden', next !== 'results');
    attractToolbar.classList.toggle('hidden', next !== 'attract');
    if (next === 'attract') {
      startAttractAnim();
    } else {
      cancelAnimationFrame(attractRaf);
    }
    if (next === 'results') {
      inactivity.reset();
    }
  };

  const durationSec = (): number => {
    const override = new URLSearchParams(window.location.search).get('duration');
    if (override) {
      const n = Number(override);
      if (!Number.isNaN(n) && n >= 5 && n <= 120) return n;
    }
    return settings.boothExpress ? 60 : 90;
  };

  const updateHud = (telemetry: RunTelemetry, elapsed: number, phase: PhaseKind): void => {
    const timeLeft = Math.max(0, Math.ceil(durationSec() - elapsed));
    root.querySelector('[data-testid="hud-time"]')!.textContent = `Time ${timeLeft}`;
    root.querySelector('[data-testid="hud-phase"]')!.textContent = phaseLabel(phase);
    root.querySelector('[data-testid="hud-score"]')!.textContent = `Score ${telemetry.score}`;
    root.querySelector('[data-testid="hud-combo"]')!.textContent = `Combo x${Math.max(1, telemetry.getStreak())}`;
    bus.publish({
      type: 'live-status',
      status: `Player in ${phaseLabel(phase)}`,
      phaseLabel: phaseLabel(phase),
      elapsedSec: elapsed,
    });
  };

  const showResults = (summary: RunSummary): void => {
    lastSummary = summary;
    recordRunStats(summary);
    const rankBadge = root.querySelector('[data-testid="result-rank-badge"]')!;
    rankBadge.textContent = summary.rank;
    rankBadge.className = rankBadgeClass(summary.rank as RankTier);
    resultsGrid.innerHTML = `
      <dt>Score</dt><dd data-testid="result-score">${summary.score}</dd>
      <dt>Accuracy</dt><dd data-testid="result-accuracy">${summary.accuracy}%</dd>
      <dt>Median RT</dt><dd data-testid="result-rt">${summary.medianReactionMs} ms</dd>
      <dt>Best Streak</dt><dd data-testid="result-streak">${summary.bestStreak}</dd>
      <dt>Rank</dt><dd data-testid="result-rank">${summary.rank}</dd>
    `;
    callsignInput.value = '';
    callsignError.textContent = '';
    submitScore.disabled = false;
    setScreen('results');
    publishBoard();
  };

  const beginRun = (): void => {
    cancelAnimationFrame(hudRaf);
    settings = loadSettings();
    engine?.destroy();
    engine = new GameEngine({
      canvas,
      durationSec: durationSec(),
      screenShake: settings.screenShake,
      audio,
      onPhaseChange: (phase) => {
        phaseText = phaseLabel(phase);
      },
      onStatus: () => undefined,
      onEnd: (telemetry) => {
        const summary = telemetry.summary(durationSec());
        showResults(summary);
      },
    });
    setScreen('playing');
    let hudTimer = 0;
    const hudLoop = (ts: number): void => {
      if (screen !== 'playing' || !engine) return;
      if (!hudTimer) hudTimer = ts;
      if (ts - hudTimer > 100) {
        updateHud(engine.getTelemetry(), engine.getElapsed(), engine.getPhase());
        hudTimer = ts;
      }
      hudRaf = requestAnimationFrame(hudLoop);
    };
    hudRaf = requestAnimationFrame(hudLoop);
    engine.start();
  };

  const returnToAttract = (): void => {
    engine?.stop();
    engine?.destroy();
    engine = null;
    inactivity.reset();
    setScreen('attract');
    bus.publish({
      type: 'live-status',
      status: 'Attract mode',
      phaseLabel: 'Idle',
      elapsedSec: 0,
    });
  };

  const startAttractAnim = (): void => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const draw = (): void => {
      if (screen !== 'attract') return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = rect.width;
      const h = rect.height;
      const t = performance.now() / 1000;
      drawAttractBackdrop(ctx, w, h, t);
      attractRaf = requestAnimationFrame(draw);
    };
    cancelAnimationFrame(attractRaf);
    attractRaf = requestAnimationFrame(draw);
  };

  root.querySelector('[data-testid="play-button"]')!.addEventListener('click', beginRun);
  root.querySelector('[data-testid="play-again"]')!.addEventListener('click', returnToAttract);
  root.querySelector('[data-testid="leaderboard-launch"]')!.addEventListener('click', openLeaderboard);
  root.querySelector('[data-testid="operator-leaderboard"]')!.addEventListener('click', openLeaderboard);

  root.querySelector('[data-testid="submit-score"]')!.addEventListener('click', () => {
    if (!lastSummary || submitScore.disabled) return;
    const tag = sanitizeCallsign(callsignInput.value);
    if (!isCallsignAllowed(tag)) {
      callsignError.textContent = 'Enter a valid 3-letter tag.';
      return;
    }
    const saved = addLeaderboardEntry({
      callsign: tag,
      score: lastSummary.score,
      accuracy: lastSummary.accuracy,
      medianReactionMs: lastSummary.medianReactionMs,
      bestStreak: lastSummary.bestStreak,
      rank: lastSummary.rank,
      timestamp: Date.now(),
    });
    if (!saved) {
      callsignError.textContent = 'Score was not saved. Check the storage notice before retrying.';
      return;
    }
    submitScore.disabled = true;
    callsignError.textContent = 'Posted to daily board.';
    publishBoard();
    inactivity.reset();
  });

  callsignInput.addEventListener('input', () => {
    callsignInput.value = sanitizeCallsign(callsignInput.value);
    inactivity.reset();
  });

  const bindToggle = (selector: string, onClick: () => void): void => {
    const el = root.querySelector(selector);
    if (el) el.addEventListener('click', onClick);
  };

  bindToggle('[data-testid="toggle-mute"]', () => {
    settings = { ...settings, muted: !settings.muted };
    audio.setMuted(settings.muted);
    saveSettings(settings);
    syncAudioShakeButtons();
  });
  bindToggle('[data-testid="toggle-mute-attract"]', () => {
    settings = { ...settings, muted: !settings.muted };
    audio.setMuted(settings.muted);
    saveSettings(settings);
    syncAudioShakeButtons();
  });
  bindToggle('[data-testid="toggle-shake"]', () => {
    settings = { ...settings, screenShake: !settings.screenShake };
    saveSettings(settings);
    syncAudioShakeButtons();
  });
  bindToggle('[data-testid="toggle-shake-attract"]', () => {
    settings = { ...settings, screenShake: !settings.screenShake };
    saveSettings(settings);
    syncAudioShakeButtons();
  });

  const persistSetting = (patch: Partial<BoothSettings>): void => {
    settings = { ...settings, ...patch };
    saveSettings(settings);
  };

  root.querySelector<HTMLInputElement>('[data-testid="booth-express"]')!.addEventListener('change', (e) => {
    persistSetting({ boothExpress: (e.target as HTMLInputElement).checked });
  });
  root.querySelector<HTMLInputElement>('[data-testid="kiosk-reset"]')!.addEventListener('change', (e) => {
    persistSetting({ kioskAutoReset: (e.target as HTMLInputElement).checked });
  });
  root.querySelector('[data-testid="reset-daily"]')!.addEventListener('click', () => {
    if (!window.confirm('Delete scores and run statistics for today (UTC)?')) return;
    resetDailyLeaderboard(todayKey());
    publishBoard();
  });
  root.querySelector('[data-testid="operator-close"]')!.addEventListener('click', () => {
    operatorOpen = false;
    operatorPanel.classList.add('hidden');
  });

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.shiftKey && e.key.toLowerCase() === 'b') {
      operatorOpen = !operatorOpen;
      operatorPanel.classList.toggle('hidden', !operatorOpen);
    }
    if (screen === 'results') inactivity.reset();
  };
  window.addEventListener('keydown', onKeyDown);

  let lastIdle = performance.now();
  const idleLoop = (): void => {
    const now = performance.now();
    const delta = now - lastIdle;
    lastIdle = now;
    if (screen === 'results' && settings.kioskAutoReset) {
      const timer = inactivity.tick(delta, true);
      const secs = Math.ceil(timer.remainingMs / 1000);
      resetCountdownEl.textContent =
        timer.state === 'expired'
          ? 'Resetting...'
          : `Auto-reset in ${secs}s (move mouse or click Play Again)`;
      if (timer.state === 'expired') {
        returnToAttract();
      }
    } else {
      resetCountdownEl.textContent = '';
      inactivity.reset();
    }
    idleRaf = requestAnimationFrame(idleLoop);
  };
  idleRaf = requestAnimationFrame(idleLoop);

  const onActivity = (): void => {
    if (screen === 'results') inactivity.reset();
  };
  window.addEventListener('mousemove', onActivity);
  window.addEventListener('mousedown', onActivity);

  startAttractAnim();
  publishBoard();

  return () => {
    cancelAnimationFrame(attractRaf);
    cancelAnimationFrame(idleRaf);
    cancelAnimationFrame(hudRaf);
    engine?.destroy();
    bus.close();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('mousemove', onActivity);
    window.removeEventListener('mousedown', onActivity);
    window.removeEventListener('cloudbreak-storage-warning', showStorageWarning);
    root.innerHTML = '';
  };
}
