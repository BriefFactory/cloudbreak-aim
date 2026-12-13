export const STUDIO_CREDIT = 'A Brief Factory game' as const;
export const GAME_TITLE = 'Cloudbreak' as const;

export const COLORS = {
  sky: '#4BA3D8',
  skyDeep: '#2E7DAC',
  alabaster: '#F4F1EA',
  charcoal: '#2A3140',
  charcoalSoft: '#3D4659',
  amber: '#E8A838',
  hit: '#6BCB9A',
  decoy: '#D94F4F',
  grid: 'rgba(42, 49, 64, 0.12)',
} as const;

export type RankTier =
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Master'
  | 'Cloudburst';

export function rankTierFromScore(score: number): RankTier {
  if (score >= 5000) return 'Cloudburst';
  if (score >= 3000) return 'Master';
  if (score >= 1500) return 'Gold';
  if (score >= 500) return 'Silver';
  return 'Bronze';
}
