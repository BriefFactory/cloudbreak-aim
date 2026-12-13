import type { LeaderboardEntry } from './storage';
import type { RankTier } from './branding';

/** Demo rows for screenshot / booth marketing only (tests call this explicitly). */
export function demoLeaderboardRows(): LeaderboardEntry[] {
  const rows: Array<Omit<LeaderboardEntry, 'timestamp'> & { timestamp?: number }> = [
    {
      callsign: 'NIM',
      score: 4820,
      accuracy: 91.2,
      medianReactionMs: 168,
      bestStreak: 14,
      rank: 'Master' as RankTier,
    },
    {
      callsign: 'CLD',
      score: 4310,
      accuracy: 88.4,
      medianReactionMs: 182,
      bestStreak: 11,
      rank: 'Master' as RankTier,
    },
    {
      callsign: 'JET',
      score: 3920,
      accuracy: 86.1,
      medianReactionMs: 201,
      bestStreak: 9,
      rank: 'Gold' as RankTier,
    },
    {
      callsign: 'SKY',
      score: 2840,
      accuracy: 79.5,
      medianReactionMs: 228,
      bestStreak: 8,
      rank: 'Gold' as RankTier,
    },
    {
      callsign: 'ARC',
      score: 1560,
      accuracy: 72.3,
      medianReactionMs: 264,
      bestStreak: 6,
      rank: 'Silver' as RankTier,
    },
    {
      callsign: 'FOX',
      score: 920,
      accuracy: 65.8,
      medianReactionMs: 298,
      bestStreak: 4,
      rank: 'Bronze' as RankTier,
    },
  ];
  const base = Date.now();
  return rows.map((r, i) => ({
    ...r,
    timestamp: base - i * 60_000,
  })) as LeaderboardEntry[];
}
