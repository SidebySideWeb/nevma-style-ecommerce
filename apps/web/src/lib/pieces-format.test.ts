import { describe, expect, it } from 'vitest';
import { formatDayMon } from './pieces';

describe('formatDayMon', () => {
  it('returns empty for empty or invalid input', () => {
    expect(formatDayMon('')).toBe('');
    expect(formatDayMon('not-a-date')).toBe('');
  });

  it('formats a London calendar day', () => {
    expect(formatDayMon('2026-10-02T17:00:00Z')).toBe('2 Oct');
  });
});
