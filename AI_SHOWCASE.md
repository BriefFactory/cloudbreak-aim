# AI Showcase: JetBrains review, testing and fix pass on Cloudbreak <!-- slopcheck:ignore -->

Project: Cloudbreak, a Brief Factory booth aim and reaction mini game

This is a historical account of the earlier JetBrains pass. Current checks and deployment controls are recorded in [REVIEW.md](REVIEW.md).

Hackathon: Cloud9 x JetBrains: Sky's The Limit Hackathon 2026 (Category 3: Event Mini Game)

## Scope of this pass

Cloudbreak was built earlier with other tools: a Vite, TypeScript and Canvas game with Vitest unit tests, Playwright end-to-end tests and a GitHub Pages deploy. This pass did not rebuild the game. It used JetBrains tools for a focused review, new unit tests and two small bug fixes in the scoring and kiosk auto-reset logic.

## Tools used

| Tool | Role in this pass |
| --- | --- |
| WebStorm 2026.3.1 (free non-commercial license) | IDE for the TypeScript and Canvas project: opened the repo, inspected sources and diffs, and provided the project model committed under `.idea/`. |
| JetBrains Air | Agent workspace used to start, follow and review the Junie session, including the side-by-side diff review of the changes. |
| Junie (Junie Lite, JetBrains AI provider) | Coding agent that planned the review, wrote the tests, reproduced the bugs, applied the fixes and ran the test suite. |

The license-dialog screenshot is omitted from the current source tree because it contains account license metadata. The original is retained in the repository history.

## The prompt

The following prompt was given to Junie in JetBrains Air:

> Review the scoring and kiosk auto-reset logic in this project. Add focused Vitest unit tests for the score calculation and the idle auto-reset timer, and fix any bug the tests reveal. Keep changes minimal and run the tests.

## What Junie did

The session took about 2 minutes. Junie worked test first:

1. **Read the existing coverage.** It noted that `src/game/scoring.ts` and `src/lib/inactivity.ts` were only covered for typical inputs, so edge behavior was unchecked.
2. **Wrote boundary tests first.** It added new cases to `tests/unit/scoring.test.ts` and `tests/unit/inactivity.test.ts` before touching implementation code.
3. **Ran the new tests and watched them fail.** Both focused tests failed at the edge cases, which confirmed two independent bugs instead of assumptions.
4. **Applied minimal fixes.** It made one small clamp in each source file.
5. **Asked for trust before running commands.** Before `npm test`, Junie asked whether to trust the project, and the project was trusted for that session.
6. **Verified.** It reported `npm test` passing all 6 test files (18 tests) and `git diff --check` passing.

![Junie session in JetBrains Air: plan, failing boundary tests, and the trust prompt before running tests](docs/ai-showcase/02-junie-plan-and-progress.png) <!-- slopcheck:ignore -->

## The two bugs and why they matter at a booth

### 1. A negative tracking-lock time could reduce the score (`src/game/scoring.ts`)

In the Moving Tracking phase, a hit earns a bonus of 1 point per 40 ms of cursor lock, capped at 60 points. The old code capped the top of the bonus but not the bottom:

```ts
// before
bonus += Math.min(60, Math.floor(params.trackingLockMs / 40));
// after
bonus += Math.min(60, Math.max(0, Math.floor(params.trackingLockMs / 40)));
```

If `trackingLockMs` were ever negative, the bonus became negative and was subtracted from the hit's base points. The new test shows the effect: a tracking hit with a streak of 1 should score 120, and with `-40` ms it scored less before the fix.

**Why it matters at a kiosk:** players at a booth compare scores on the daily leaderboard, so every point has to be earned the same way. A hit should never cost points because of a bad timing value. In the current engine, lock time only grows by frame steps, so this is a defensive fix against bad or future inputs rather than a bug seen in normal play. The fix keeps the 60-point cap and makes the bonus floor at zero.

### 2. A negative frame delta could add time back to the idle countdown (`src/lib/inactivity.ts`)

On the results screen, the kiosk auto-reset counts down 20 seconds of idle time and then returns to the attract screen. The timer subtracted the frame delta directly:

```ts
// before
remaining = Math.max(0, remaining - deltaMs);
// after
remaining = Math.max(0, remaining - Math.max(0, deltaMs));
```

A negative `deltaMs` was added back to `remaining`, so the countdown could stall or grow. The new test ticks the timer with `-1000` ms and expects the remaining time to stay at 10,000 ms.

**Why it matters at a kiosk:** the auto-reset is what frees the booth for the next player. If the countdown can be pushed back, a results screen could stay up longer than intended, or show a confusing countdown. The delta in `gameApp.ts` comes from `performance.now()`, which is monotonic, so again this is a guard against unexpected inputs, and it keeps the idle reset predictable.

![Junie summary in JetBrains Air: changes, verification with 18 passing tests, and the 4 changed files](docs/ai-showcase/04-test-results.png) <!-- slopcheck:ignore -->

## Human review in Air's diff view

Junie's changes were left uncommitted and reviewed by a person in the Air diff view before anything went into git. The review checked that:

- Each source change is a single clamp, with no unrelated refactoring.
- The 60-point tracking bonus cap is unchanged.
- The new tests assert exact values (for example `toBe(266)` for a reaction hit with streak 4 and 170 ms reaction, replacing the earlier `toBeGreaterThan(150)`).
- The tracking bonus cases cover 0, 40, 10,000 and -40 ms, and the timer tests cover the armed countdown, warning and expired states, reset after activity, and a negative delta.
- Nothing in the diff contains personal information.

![Air diff review of scoring.ts, showing the tracking bonus clamp](docs/ai-showcase/03-diff-review.png) <!-- slopcheck:ignore -->

## Test results

After the review, the suite was run again from the command line:

```bash
npx vitest run
```

Result: 6 test files passed, 18 tests passed.

## What was validated manually

- Reviewed each changed line in Air's diff view, as described above.
- Re-ran the unit tests outside the agent session.
- Checked the callers: `gameApp.ts` feeds the idle timer with `performance.now()` deltas, and the engine grows tracking lock time by frame steps, to judge how reachable each bug is in real play.
- At the time of that pass, the GitHub Pages workflow ran the build and tests on `main` pushes. The source publication procedure now requires disabling that workflow at repository level before a push.

Not covered by this pass: booth hardware frame rate, hall audio levels and second-monitor leaderboard sync were not re-tested here.

## Evidence in this repo

- `.idea/`: WebStorm project files (`workspace.xml` and other per-user files stay ignored by `.idea/.gitignore`).
- `docs/ai-showcase/`: the three session screenshots embedded above. <!-- slopcheck:ignore -->

## Build commands (for judges)

```bash
npm install
npm run build
npm test
npm run test:e2e
```

Live demo: https://brieffactory.github.io/cloudbreak-aim/

This project is original work and does not imply endorsement by Cloud9 or JetBrains.
