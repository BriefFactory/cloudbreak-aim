import type { RankTier } from './branding';

export function rankBadgeClass(rank: RankTier): string {
  switch (rank) {
    case 'Bronze':
      return 'rank-badge rank-bronze';
    case 'Silver':
      return 'rank-badge rank-silver';
    case 'Gold':
      return 'rank-badge rank-gold';
    case 'Master':
      return 'rank-badge rank-master';
    case 'Cloudburst':
      return 'rank-badge rank-cloudburst';
    default: {
      const _never: never = rank;
      return _never;
    }
  }
}

export function rankBadgeLabel(rank: RankTier): string {
  return rank;
}