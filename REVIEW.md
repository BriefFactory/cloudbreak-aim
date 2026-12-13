# Source review, 2026-12-13

This pass checks the existing game source, local persistence and a built-browser path. It does not establish booth performance or competitive score integrity.

## Changes

- Validate saved callsigns, ranks, numeric results, daily statistics and boolean settings before rendering. Invalid data gets a visible notice. Malformed JSON is not overwritten during a score post.
- Report blocked storage and quota failures. A failed post remains retryable and never says it was saved. Disable posting after a successful post for that run.
- Reset run statistics even when no score has been posted. Confirm deletion of the current UTC day's records.
- Cancel the idle and HUD animation frames on teardown. Recalculate drone hover after movement, and clear the combo after an early shot.
- Fit the attract, results and board layouts on a narrow screen. This does not add touch aiming.
- Include the full DM Sans and DM Mono OFL notices in the built output.
- Preserve the existing deployment definition. Pages settings were read as workflow-based. Source publication requires disabling the existing workflow at repository level and verifying `disabled_manually` before a push. No deployment or Pages setting was changed by this review.
- Omit the license-dialog screenshot from the current tree because it contains account license metadata. Original history and a private custody copy are preserved.

## Checks performed

The locked install used `npm ci --ignore-scripts --no-audit --no-fund`. No lifecycle script ran. TypeScript, the Vite build and all 28 Vitest tests passed. New tests cover invalid and blocked storage, quota failure, invalid tags, the fifty-entry cap, statistics-only reset, early-shot combo reset and stale drone hover.

`node tests/browser.cjs` passed through intercepted built files with zero external requests and zero page errors. It rendered attract and leaderboard screens at 390, 768 and 1440 pixels, completed two five-second games after their countdowns, posted a score, checked the duplicate-post guard, rejected an injected row and showed a failed save with storage blocked. Screenshots of desktop and narrow attract, board and results screens were inspected. This check used the installed Chromium and Playwright 1.62.1; the locked dependency is 1.66.0.

The copy check covered README, this record, the historical AI report, source and tests. One automated debug-output note is intentional: the browser test prints its terminal result. No HARD or SOFT findings remain in that scope. The Slop Cop review led to boundary fixes and checks, not a visual redesign.

## Limits

The original multi-window Playwright suite, screenshot generator, video recorder, physical booth, hall audio and real second-monitor synchronization were not run. The recorder retains its existing POSIX process shutdown and requires FFmpeg; it is not a verified Windows command. Existing media use demonstration scores, not measured player results. They were not regenerated.

Browser storage remains local, editable and device-specific. This is an offline booth board, not an authenticated contest backend. Separate leaderboard and statistics keys cannot be updated atomically; a partial storage failure is reported. No full accessibility conformance or visual-regression baseline comparison is claimed. Aiming requires a mouse.
