import type { RankTier } from './branding';

export interface RunSummary {
  score: number;
  accuracy: number;
  medianReactionMs: number;
  bestStreak: number;
  rank: RankTier;
  durationSec: number;
}

export interface LeaderboardEntry {
  callsign: string;
  score: number;
  accuracy: number;
  medianReactionMs: number;
  bestStreak: number;
  rank: RankTier;
  timestamp: number;
}

export interface DailyStats {
  dateKey: string;
  runsPlayed: number;
  fastestReactionMs: number | null;
  highestAccuracy: number;
}

export interface BoothSettings {
  boothExpress: boolean;
  kioskAutoReset: boolean;
  screenShake: boolean;
  muted: boolean;
}

const ENTRIES_KEY = 'cloudbreak-aim:leaderboard';
const STATS_KEY = 'cloudbreak-aim:daily-stats';
const SETTINGS_KEY = 'cloudbreak-aim:settings';

export function todayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function loadSettings(): BoothSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings();
    const parsed = JSON.parse(raw) as Partial<BoothSettings>;
    return { ...defaultSettings(), ...parsed };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings: BoothSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function defaultSettings(): BoothSettings {
  return {
    boothExpress: false,
    kioskAutoReset: true,
    screenShake: true,
    muted: false,
  };
}

export function loadLeaderboard(dateKey = todayKey()): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(ENTRIES_KEY);
    if (!raw) return [];
    const all = JSON.parse(raw) as Record<string, LeaderboardEntry[]>;
    return (all[dateKey] ?? []).slice().sort((a, b) => b.score - a.score);
  } catch {
    return [];
  }
}

export function writeLeaderboardForDay(
  entries: LeaderboardEntry[],
  dateKey = todayKey(),
): LeaderboardEntry[] {
  const raw = localStorage.getItem(ENTRIES_KEY);
  const all: Record<string, LeaderboardEntry[]> = raw
    ? (JSON.parse(raw) as Record<string, LeaderboardEntry[]>)
    : {};
  const sorted = entries.slice().sort((a, b) => b.score - a.score);
  all[dateKey] = sorted;
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(all));
  return sorted;
}

export function addLeaderboardEntry(
  entry: LeaderboardEntry,
  dateKey = todayKey(),
): LeaderboardEntry[] {
  const raw = localStorage.getItem(ENTRIES_KEY);
  const all: Record<string, LeaderboardEntry[]> = raw
    ? (JSON.parse(raw) as Record<string, LeaderboardEntry[]>)
    : {};
  const list = all[dateKey] ?? [];
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  all[dateKey] = list.slice(0, 50);
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(all));
  return all[dateKey].slice(0, 10);
}

export function resetDailyLeaderboard(dateKey = todayKey()): void {
  const raw = localStorage.getItem(ENTRIES_KEY);
  if (!raw) return;
  const all = JSON.parse(raw) as Record<string, LeaderboardEntry[]>;
  delete all[dateKey];
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(all));
  resetDailyStats(dateKey);
}

export function loadDailyStats(dateKey = todayKey()): DailyStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return emptyStats(dateKey);
    const all = JSON.parse(raw) as Record<string, DailyStats>;
    return all[dateKey] ?? emptyStats(dateKey);
  } catch {
    return emptyStats(dateKey);
  }
}

export function recordRunStats(summary: RunSummary, dateKey = todayKey()): DailyStats {
  const raw = localStorage.getItem(STATS_KEY);
  const all: Record<string, DailyStats> = raw
    ? (JSON.parse(raw) as Record<string, DailyStats>)
    : {};
  const prev = all[dateKey] ?? emptyStats(dateKey);
  const fastest =
    summary.medianReactionMs > 0
      ? prev.fastestReactionMs === null
        ? summary.medianReactionMs
        : Math.min(prev.fastestReactionMs, summary.medianReactionMs)
      : prev.fastestReactionMs;
  const next: DailyStats = {
    dateKey,
    runsPlayed: prev.runsPlayed + 1,
    fastestReactionMs: fastest,
    highestAccuracy: Math.max(prev.highestAccuracy, summary.accuracy),
  };
  all[dateKey] = next;
  localStorage.setItem(STATS_KEY, JSON.stringify(all));
  return next;
}

function emptyStats(dateKey: string): DailyStats {
  return {
    dateKey,
    runsPlayed: 0,
    fastestReactionMs: null,
    highestAccuracy: 0,
  };
}

function resetDailyStats(dateKey: string): void {
  const raw = localStorage.getItem(STATS_KEY);
  if (!raw) return;
  const all = JSON.parse(raw) as Record<string, DailyStats>;
  delete all[dateKey];
  localStorage.setItem(STATS_KEY, JSON.stringify(all));
}