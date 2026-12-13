import { describe, expect, it } from 'vitest';
import { isCallsignAllowed, sanitizeCallsign } from '../../src/lib/profanity';

describe('profanity filter', () => {
  it('sanitizes callsigns to three letters', () => {
    expect(sanitizeCallsign('ab!')).toBe('AB');
    expect(sanitizeCallsign('cloud')).toBe('CLO');
  });

  it('blocks profane tags', () => {
    expect(isCallsignAllowed('SKY')).toBe(true);
    expect(isCallsignAllowed('ASS')).toBe(false);
    expect(isCallsignAllowed('AA')).toBe(false);
  });
});