import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { rankTierFromScore, STUDIO_CREDIT } from '../../src/lib/branding';

const FORBIDDEN_NAME_PATTERNS = [/\bmichael\b/i, /\bgould\b/i, /\bmgould\b/i];

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

function collectTextFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (
      entry === 'node_modules' ||
      entry === 'dist' ||
      entry === '.git' ||
      entry === 'tests'
    )
      continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) collectTextFiles(full, acc);
    else if (/\.(ts|tsx|html|css|md|json)$/.test(entry)) acc.push(full);
  }
  return acc;
}

describe('branding guardrails', () => {
  it('uses studio credit constant', () => {
    expect(STUDIO_CREDIT).toBe('A Brief Factory game');
    expect(
      readFileSync(join(ROOT, 'src/lib/branding.ts'), 'utf8'),
    ).toContain("export const GAME_TITLE = 'Cloudbreak'");
  });

  it('maps rank tiers', () => {
    expect(rankTierFromScore(100)).toBe('Bronze');
    expect(rankTierFromScore(5200)).toBe('Cloudburst');
  });

  it('has no em dashes in user-facing text files', () => {
    const files = collectTextFiles(ROOT);
    const offenders: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      if (/[\u2013\u2014]/.test(text)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });

  it('has no forbidden personal name patterns', () => {
    const files = collectTextFiles(join(ROOT, 'src'));
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const pattern of FORBIDDEN_NAME_PATTERNS) {
        expect(pattern.test(text), `${file} matched ${pattern}`).toBe(false);
      }
    }
  });
});