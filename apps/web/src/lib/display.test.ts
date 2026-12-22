import { afterEach, describe, expect, it } from 'vitest';
import {
  applyDisplayEnv,
  flagsFromDisplay,
  isUpcomingAt,
  priceRevealedCopy,
  releaseLabel,
  HIDDEN_DISPLAY,
} from './display';
import { ui } from '../content/ui';

const NOW = Date.parse('2026-10-23T13:00:00Z');
const UPCOMING = '2026-12-04T18:00:00Z';
const OPEN = '2026-10-02T17:00:00Z';

afterEach(() => {
  delete process.env.DISPLAY_SHOW_DROP_DATES;
  delete process.env.DISPLAY_SHOW_EDITION_NUMBERS;
  delete process.env.DISPLAY_SHOW_EDITION_FILM;
});

describe('display flags', () => {
  it('treats missing values as false', () => {
    expect(flagsFromDisplay(null)).toEqual(HIDDEN_DISPLAY);
    expect(flagsFromDisplay({})).toEqual(HIDDEN_DISPLAY);
    expect(flagsFromDisplay({ showDropDates: false, showEditionNumbers: null })).toEqual(
      HIDDEN_DISPLAY,
    );
  });

  it('only explicit true turns a switch on', () => {
    expect(
      flagsFromDisplay({
        showDropDates: true,
        showEditionNumbers: true,
        showEditionFilm: true,
      }),
    ).toEqual({
      showDropDates: true,
      showEditionNumbers: true,
      showEditionFilm: true,
    });
  });

  it('lets env override a Sanity flag', () => {
    process.env.DISPLAY_SHOW_DROP_DATES = 'true';
    process.env.DISPLAY_SHOW_EDITION_NUMBERS = '1';
    expect(applyDisplayEnv(HIDDEN_DISPLAY)).toEqual({
      showDropDates: true,
      showEditionNumbers: true,
      showEditionFilm: false,
    });
  });
});

describe('releaseLabel', () => {
  const on = { ...HIDDEN_DISPLAY, showDropDates: true };

  it('returns the old dated copy when dates are on', () => {
    expect(releaseLabel(OPEN, on, NOW, 'releasedShort')).toBe('Released 2 Oct 2026');
    expect(releaseLabel(UPCOMING, on, NOW, 'announceRest')).toBe(' · drops Fri 4 Dec, 18:00 GMT');
    expect(releaseLabel(UPCOMING, on, NOW, 'comingShort')).toBe('Coming Fri 4 Dec');
  });

  it('hides dates: upcoming is neutral, open drops the date', () => {
    expect(isUpcomingAt(UPCOMING, NOW)).toBe(true);
    expect(releaseLabel(UPCOMING, HIDDEN_DISPLAY, NOW, 'releasedShort')).toBe(ui.display.releasedSoon);
    expect(releaseLabel(OPEN, HIDDEN_DISPLAY, NOW, 'releasedShort')).toBe('');
    expect(releaseLabel(OPEN, HIDDEN_DISPLAY, NOW, 'releasedLong')).toBe('');
    expect(releaseLabel(UPCOMING, HIDDEN_DISPLAY, NOW, 'announceRest')).toBe(' · coming soon');
    expect(releaseLabel(UPCOMING, HIDDEN_DISPLAY, NOW, 'comingShort')).toBe(ui.display.comingSoon);
    expect(releaseLabel(OPEN, HIDDEN_DISPLAY, NOW, 'dayMonth')).toBe('');
  });

  it('price revealed copy follows the date switch', () => {
    expect(priceRevealedCopy(HIDDEN_DISPLAY)).toBe(ui.display.priceRevealedSoon);
    expect(priceRevealedCopy(on)).toBe(ui.product.priceRevealed);
  });
});

describe('visibleSiteCopy', () => {
  it('strips drop dates and edition marks when switches are off', async () => {
    const { visibleSiteCopy } = await import('./display');
    const summary =
      'An overshirt, a suede cap and a silk square, five of each. Revealed on Friday 4 December at 18:00 GMT. People on the list hear first.';
    expect(visibleSiteCopy(summary, HIDDEN_DISPLAY)).toBe(
      'An overshirt, a suede cap and a silk square. Revealed. People on the list hear first.',
    );
    expect(visibleSiteCopy('Definition Tee · Bone, M · N° 2 of 5 · €91.00', HIDDEN_DISPLAY)).toBe(
      'Definition Tee · Bone, M · €91.00',
    );
    expect(visibleSiteCopy(summary, { ...HIDDEN_DISPLAY, showDropDates: true, showEditionNumbers: true })).toBe(
      summary,
    );
  });
});
