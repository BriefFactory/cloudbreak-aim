import { beforeEach, describe, expect, it } from 'vitest';
import {
  addLeaderboardEntry,
  loadLeaderboard,
  recordRunStats,
  resetDailyLeaderboard,
  todayKey,
} from '../../src/lib/storage';

describe('leaderboard persistence', () => {
  const dateKey = '2099-01-01';

  beforeEach(() => {
    localStorage.clear();
    resetDailyLeaderboard(dateKey);
  });

  it('stores and sorts daily entries', () => {
    addLeaderboardEntry(
      {
        callsign: 'SKY',
        score: 900,
        accuracy: 70,
        medianReactionMs: 240,
        bestStreak: 5,
        rank: 'Silver',
        timestamp: 1,
      },
      dateKey,
    );
    addLeaderboardEntry(
      {
        callsign: 'ARC',
        score: 1200,
        accuracy: 82,
        medianReactionMs: 190,
        bestStreak: 8,
        rank: 'Gold',
        timestamp: 2,
      },
      dateKey,
    );
    const board = loadLeaderboard(dateKey);
    expect(board[0]?.callsign).toBe('ARC');
    expect(board).toHaveLength(2);
  });

  it('updates daily stats on run record', () => {
    const stats = recordRunStats(
      {
        score: 400,
        accuracy: 60,
        medianReactionMs: 210,
        bestStreak: 3,
        rank: 'Bronze',
        durationSec: 90,
      },
      dateKey,
    );
    expect(stats?.runsPlayed).toBe(1);
    expect(stats?.fastestReactionMs).toBe(210);
    expect(stats?.highestAccuracy).toBe(60);
    expect(todayKey(new Date('2099-01-01'))).toBe(dateKey);
  });
});
