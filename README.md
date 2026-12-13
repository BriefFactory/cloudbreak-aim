# Cloudbreak

**A Brief Factory game** for the Cloud9 x JetBrains: Sky's The Limit Hackathon 2026 (Category 3: Event Mini Game).

Cloudbreak is a booth-ready, mouse-only competitive aim and reaction mini-game. One big **PLAY** button drops players into a 90-second sky range across three 30-second phases: static flicks, moving tracking, and a reaction finale with decoys. Runs are scored locally with offline daily leaderboards synced across booth displays.

This project is original work and does not imply endorsement by Cloud9 or JetBrains.

## How to run

```bash
npm install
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

1. **Main display:** open the built app at full screen on the primary monitor.
2. **Leaderboard display:** click **Open Leaderboard Window** on the attract screen, or open the same build with `?mode=leaderboard` on the second monitor.
3. **Operator controls:** press **Shift+B** for the Booth Operator panel:
   - Toggle **Booth Express** (60-second runs)
   - Toggle **kiosk auto-reset** on the results screen (20-second idle countdown)
   - Reset daily scores
   - Launch the leaderboard window
4. **Audio / feel:** use **Mute** and **Shake On/Off** in the top-right toolbar.
5. **Daily rollover:** leaderboard keys are stored per calendar day in `localStorage`.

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
```

`npm run screenshots` writes 1920x1080 images to `media/`.

## URL parameters

| Parameter | Purpose |
| --- | --- |
| `?mode=leaderboard` | Second-monitor spectator leaderboard |
| `?duration=8` | Short run length for QA (5 to 120 seconds) |

## Built with

- Built with WebStorm and JetBrains Air (with the Junie agent) for the review, testing and fix pass described in [AI_SHOWCASE.md](AI_SHOWCASE.md).

## License

MIT. See [LICENSE](LICENSE).