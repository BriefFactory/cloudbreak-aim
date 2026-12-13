import type { RankTier } from './branding';
import { isCallsignAllowed } from './profanity';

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
let warning = '';

export function storageWarning(): string {
  return warning;
}

function warn(message: string): void {
  warning = message;
  window.dispatchEvent(new Event('cloudbreak-storage-warning'));
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readStore(key: string): Record<string, unknown> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const value: unknown = JSON.parse(raw);
    if (!object(value)) throw new Error('Invalid saved object');
    return value;
  } catch {
    warn('Saved data could not be read. Scores and settings may be unavailable. Check browser site storage before continuing.');
    return null;
  }
}

function writeStore(key: string, value: object): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    warn('Changes were not saved. Allow browser site storage and check available space before retrying.');
    return false;
  }
}

function nonnegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function validEntry(value: unknown): value is LeaderboardEntry {
  return object(value) && typeof value.callsign === 'string' && isCallsignAllowed(value.callsign)
    && nonnegative(value.score) && nonnegative(value.accuracy) && value.accuracy <= 100
    && nonnegative(value.medianReactionMs) && nonnegative(value.bestStreak)
    && nonnegative(value.timestamp)
    && typeof value.rank === 'string'
    && ['Bronze', 'Silver', 'Gold', 'Master', 'Cloudburst'].includes(value.rank);
}

function entriesFor(all: Record<string, unknown>, dateKey: string): LeaderboardEntry[] {
  const raw = all[dateKey];
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    warn('Invalid saved scores were not loaded. Check browser site storage before continuing.');
    return [];
  }
  const entries = raw.filter(validEntry);
  if (entries.length !== raw.length) warn('Invalid saved scores were not loaded.');
  return entries.sort((a, b) => b.score - a.score).slice(0, 50);
}

export function todayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function loadSettings(): BoothSettings {
  const settings = defaultSettings();
  const parsed = readStore(SETTINGS_KEY);
  if (!parsed) return settings;
  for (const key of Object.keys(settings) as (keyof BoothSettings)[]) {
    if (typeof parsed[key] === 'boolean') settings[key] = parsed[key];
    else if (parsed[key] !== undefined) warn('Invalid saved settings were not loaded.');
  }
  return settings;
}

export function saveSettings(settings: BoothSettings): boolean {
  return writeStore(SETTINGS_KEY, settings);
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
  const all = readStore(ENTRIES_KEY);
  return all ? entriesFor(all, dateKey) : [];
}

export function writeLeaderboardForDay(
  entries: LeaderboardEntry[],
  dateKey = todayKey(),
): LeaderboardEntry[] | null {
  if (!entries.every(validEntry)) throw new Error('Invalid leaderboard entry');
  const all = readStore(ENTRIES_KEY);
  if (!all) return null;
  const sorted = entries.slice().sort((a, b) => b.score - a.score).slice(0, 50);
  all[dateKey] = sorted;
  return writeStore(ENTRIES_KEY, all) ? sorted : null;
}

export function addLeaderboardEntry(
  entry: LeaderboardEntry,
  dateKey = todayKey(),
): LeaderboardEntry[] | null {
  if (!validEntry(entry)) throw new Error('Invalid leaderboard entry');
  const all = readStore(ENTRIES_KEY);
  if (!all) return null;
  const list = [...entriesFor(all, dateKey), entry].sort((a, b) => b.score - a.score).slice(0, 50);
  all[dateKey] = list;
  return writeStore(ENTRIES_KEY, all) ? list.slice(0, 10) : null;
}

export function resetDailyLeaderboard(dateKey = todayKey()): boolean {
  const all = readStore(ENTRIES_KEY);
  const stats = readStore(STATS_KEY);
  if (!all || !stats) return false;
  delete all[dateKey];
  delete stats[dateKey];
  return writeStore(ENTRIES_KEY, all) && writeStore(STATS_KEY, stats);
}

export function loadDailyStats(dateKey = todayKey()): DailyStats {
  const all = readStore(STATS_KEY);
  return statsFor(all ?? {}, dateKey);
}

function statsFor(all: Record<string, unknown>, dateKey: string): DailyStats {
  const raw = all[dateKey];
  if (raw === undefined) return emptyStats(dateKey);
  if (object(raw) && raw.dateKey === dateKey && nonnegative(raw.runsPlayed)
    && Number.isSafeInteger(raw.runsPlayed) && nonnegative(raw.highestAccuracy) && raw.highestAccuracy <= 100
    && (raw.fastestReactionMs === null || nonnegative(raw.fastestReactionMs))) {
    return raw as unknown as DailyStats;
  }
  warn('Invalid saved daily statistics were not loaded.');
  return emptyStats(dateKey);
}

export function recordRunStats(summary: RunSummary, dateKey = todayKey()): DailyStats | null {
  const all = readStore(STATS_KEY);
  if (!all) return null;
  const prev = statsFor(all, dateKey);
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
  return writeStore(STATS_KEY, all) ? next : null;
}

function emptyStats(dateKey: string): DailyStats {
  return {
    dateKey,
    runsPlayed: 0,
    fastestReactionMs: null,
    highestAccuracy: 0,
  };
}
