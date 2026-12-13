import { CloudbreakBus } from '../lib/broadcast';
import { GAME_TITLE, STUDIO_CREDIT } from '../lib/branding';
import { rankBadgeClass } from '../lib/rankBadge';
import { loadDailyStats, loadLeaderboard, storageWarning, todayKey } from '../lib/storage';
import '../styles/global.css';

export function mountLeaderboardApp(root: HTMLElement): () => void {
  const bus = new CloudbreakBus();
  let liveStatus = 'Waiting for players...';

  root.innerHTML = `
    <div class="leaderboard-root" data-testid="leaderboard-root">
      <p class="storage-warning" data-testid="storage-warning" role="status" hidden></p>
      <header class="leaderboard-header">
        <div>
          <p class="attract-sub" style="margin:0;">${STUDIO_CREDIT}</p>
          <h1 style="margin:0.25rem 0 0;font-size:2.5rem;">${GAME_TITLE}</h1>
          <p style="margin:0.35rem 0 0;opacity:0.8;">Daily booth leaderboard (offline)</p>
        </div>
        <div style="text-align:right;font-family:DM Mono,monospace;font-size:0.85rem;">
          <div data-testid="board-date"></div>
          <div data-testid="board-stats"></div>
        </div>
      </header>
      <table class="leaderboard-table" data-testid="leaderboard-table">
        <thead>
          <tr><th>#</th><th>Tag</th><th>Score</th><th>Acc</th><th>RT</th><th>Rank</th></tr>
        </thead>
        <tbody data-testid="leaderboard-body"></tbody>
      </table>
      <div class="live-ticker" data-testid="live-ticker">${liveStatus}</div>
    </div>
  `;

  const body = root.querySelector('[data-testid="leaderboard-body"]')!;
  const statsEl = root.querySelector('[data-testid="board-stats"]')!;
  const dateEl = root.querySelector('[data-testid="board-date"]')!;
  const ticker = root.querySelector('[data-testid="live-ticker"]')!;
  const warningEl = root.querySelector<HTMLElement>('[data-testid="storage-warning"]')!;
  const showStorageWarning = (): void => {
    warningEl.textContent = storageWarning();
    warningEl.hidden = !storageWarning();
  };
  window.addEventListener('cloudbreak-storage-warning', showStorageWarning);
  showStorageWarning();

  const render = (): void => {
    const dateKey = todayKey();
    dateEl.textContent = `Session ${dateKey} (UTC)`;
    const entries = loadLeaderboard(dateKey).slice(0, 10);
    const stats = loadDailyStats(dateKey);
    statsEl.innerHTML = `
      Runs: ${stats.runsPlayed}<br/>
      Fastest RT: ${stats.fastestReactionMs ?? 'n/a'} ms<br/>
      Peak accuracy: ${stats.highestAccuracy}%
    `;
    if (entries.length === 0) {
      body.innerHTML = `<tr><td colspan="6">No scores yet. Step up and play.</td></tr>`;
      return;
    }
    body.innerHTML = entries
      .map(
        (e, i) =>
          `<tr data-testid="board-row"><td>${i + 1}</td><td>${e.callsign}</td><td>${e.score}</td><td>${e.accuracy}%</td><td>${e.medianReactionMs} ms</td><td><span class="${rankBadgeClass(e.rank)}">${e.rank}</span></td></tr>`,
      )
      .join('');
  };

  const unsubscribe = bus.subscribe((msg) => {
    if (msg.type === 'leaderboard') {
      render();
    }
    if (msg.type === 'live-status') {
      liveStatus = msg.status;
      ticker.textContent = liveStatus;
    }
  });

  const storageListener = (e: StorageEvent): void => {
    if (e.key?.startsWith('cloudbreak-aim:')) render();
  };
  window.addEventListener('storage', storageListener);

  render();
  bus.publish({ type: 'ping' });

  const interval = window.setInterval(render, 2000);

  return () => {
    unsubscribe();
    window.removeEventListener('storage', storageListener);
    window.removeEventListener('cloudbreak-storage-warning', showStorageWarning);
    clearInterval(interval);
    bus.close();
    root.innerHTML = '';
  };
}
