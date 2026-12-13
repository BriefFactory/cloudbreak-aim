# Cloudbreak

A Brief Factory game for the Cloud9 x JetBrains: Sky's The Limit Hackathon 2026 (Category 3: Event Mini Game).

Cloudbreak is a mouse-only aim and reaction mini-game for event booths. One big PLAY button drops players into a 90-second sky range across three 30-second phases: static flicks, moving tracking, and a reaction finale with decoys. Runs are scored locally with offline daily leaderboards synced across booth displays.

This project is original work and does not imply endorsement by Cloud9 or JetBrains.

## How to run

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`).

### Production build (offline kiosk)

```bash
npm run build
npm run preview
```

Deploy the `dist/` folder to any static host or open `dist/index.html` from a local static server. No CDN calls are required at runtime; fonts ship with the bundle.

## Booth setup

1. Main display: open the built app at full screen on the primary monitor.
2. Leaderboard display: click **Open Leaderboard Window** on the attract screen, or open the same build with `?mode=leaderboard` on the second monitor.
3. Operator controls: press **Shift+B** for the Booth Operator panel:
   - Toggle **Booth Express** (60-second runs)
   - Toggle **kiosk auto-reset** on the results screen (20-second idle countdown)
   - Reset daily scores
   - Launch the leaderboard window
4. Audio and feel: use **Mute** and **Shake On/Off** in the top-right toolbar.
5. Daily rollover: leaderboard keys use UTC calendar days in `localStorage`, not the booth's local timezone. Storage problems appear as a notice; a failed post never shows as saved.

## Gameplay methodology

| Phase | Time (90s mode) | Focus |
| --- | --- | --- |
| Static Flicks | 0 to 30s | High-contrast orbs with telegraph rings. Chain hits raise combo multiplier. |
| Moving Tracking | 30 to 60s | Drones with varied velocity. Sustained cursor lock adds bonus points. |
| Reaction Pop | 60 to 90s | Fast targets with reaction-time bonuses. Red decoys apply score penalties. |

Scoring uses phase base points, combo multiplier, reaction bonuses, and tracking lock bonuses. Results show score, accuracy, median reaction time, best streak, and rank tier (Bronze through Cloudburst).

## Tests

```bash
npm test
npx playwright install chromium
npm run test:e2e
npm run screenshots
node tests/browser.cjs
```

`npm run screenshots` writes 1920x1080 images to `media/`.

`node tests/browser.cjs` checks the built `dist/` through intercepted local files. It needs the Chromium installation above, makes no external requests, and writes to `browser-results/`. It checks attract and board layouts at 390, 768 and 1440 pixels, posting, invalid saved data and blocked storage. The game itself requires a mouse; this is not a touch-control implementation.

The existing `media/` captures and recording script use synthetic scores for demonstration. They are not player performance evidence. The full Playwright suite and video recorder remain separate from this focused check. See [REVIEW.md](REVIEW.md) for tested scope and limits.

The source publication procedure disables the existing Pages workflow at repository level before updating `main`. The checked-in workflow definition retains its original push trigger. Enabling that workflow again allows source pushes to deploy the game.

## URL parameters

| Parameter | Purpose |
| --- | --- |
| `?mode=leaderboard` | Second-monitor spectator leaderboard |
| `?duration=8` | Short run length for QA (5 to 120 seconds) |

## Built with

- WebStorm and JetBrains Air (with the Junie agent) for the review, testing and fix pass described in [AI_SHOWCASE.md](AI_SHOWCASE.md).

## License

MIT. See [LICENSE](LICENSE).
DM Sans and DM Mono retain their full OFL notices under `public/fonts/`.
