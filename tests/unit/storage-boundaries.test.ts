import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addLeaderboardEntry, loadDailyStats, loadLeaderboard, loadSettings,
  recordRunStats, resetDailyLeaderboard, saveSettings, storageWarning,
  type LeaderboardEntry,
} from '../../src/lib/storage';
import { isCallsignAllowed } from '../../src/lib/profanity';

const day = '2099-01-01';
const entry: LeaderboardEntry = {
  callsign: 'SKY', score: 900, accuracy: 70, medianReactionMs: 240,
  bestStreak: 5, rank: 'Silver', timestamp: 1,
};

describe('saved data boundaries', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('rejects injected rows and invalid scalar fields while retaining valid rows', () => {
    const rows = [entry, { ...entry, callsign: '<x>' }, { ...entry, rank: '<img>' },
      { ...entry, score: '900' }, { ...entry, accuracy: 101 }, null];
    localStorage.setItem('cloudbreak-aim:leaderboard', JSON.stringify({ [day]: rows }));
    expect(loadLeaderboard(day)).toEqual([entry]);
    expect(storageWarning()).toContain('Invalid saved scores');
  });

  it('does not overwrite malformed saved JSON during a post', () => {
    localStorage.setItem('cloudbreak-aim:leaderboard', '{broken');
    expect(addLeaderboardEntry(entry, day)).toBeNull();
    expect(localStorage.getItem('cloudbreak-aim:leaderboard')).toBe('{broken');
    expect(storageWarning()).toContain('could not be read');
  });

  it('returns failure on quota exhaustion instead of claiming a saved score', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Full', 'QuotaExceededError'); });
    expect(addLeaderboardEntry(entry, day)).toBeNull();
    expect(recordRunStats({ ...entry, durationSec: 90 }, day)).toBeNull();
    expect(saveSettings(loadSettings())).toBe(false);
    expect(storageWarning()).toContain('not saved');
  });

  it('handles blocked storage reads without breaking the game', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('Denied', 'SecurityError'); });
    expect(loadLeaderboard(day)).toEqual([]);
    expect(loadDailyStats(day).runsPlayed).toBe(0);
    expect(loadSettings().muted).toBe(false);
    expect(addLeaderboardEntry(entry, day)).toBeNull();
    expect(storageWarning()).toContain('could not be read');
  });

  it('accepts only boolean settings and excludes unknown fields', () => {
    localStorage.setItem('cloudbreak-aim:settings', JSON.stringify({ muted: 'false', screenShake: false, unexpected: 1 }));
    expect(loadSettings()).toEqual({ muted: false, screenShake: false, boothExpress: false, kioskAutoReset: true });
  });

  it('does not interpolate malformed daily statistics', () => {
    localStorage.setItem('cloudbreak-aim:daily-stats', JSON.stringify({ [day]: { dateKey: day, runsPlayed: '<img>', highestAccuracy: 0 } }));
    expect(loadDailyStats(day)).toEqual({ dateKey: day, runsPlayed: 0, fastestReactionMs: null, highestAccuracy: 0 });
  });

  it('resets statistics even if no score has been posted and keeps other days', () => {
    recordRunStats({ ...entry, durationSec: 90 }, day);
    addLeaderboardEntry(entry, '2099-01-02');
    expect(resetDailyLeaderboard(day)).toBe(true);
    expect(loadDailyStats(day).runsPlayed).toBe(0);
    expect(loadLeaderboard('2099-01-02')).toEqual([entry]);
  });

  it('enforces the callsign alphabet at the shared boundary', () => {
    for (const tag of ['<x>', '123', 'aBc', 'C9A']) expect(isCallsignAllowed(tag)).toBe(false);
    expect(() => addLeaderboardEntry({ ...entry, callsign: '<x>' }, day)).toThrow('Invalid leaderboard entry');
  });

  it('retains the highest fifty entries in descending order', () => {
    for (let i = 0; i < 55; i++) addLeaderboardEntry({ ...entry, score: i }, day);
    expect(loadLeaderboard(day)).toHaveLength(50);
    expect(loadLeaderboard(day)[0]?.score).toBe(54);
    expect(loadLeaderboard(day)[49]?.score).toBe(5);
  });
});
