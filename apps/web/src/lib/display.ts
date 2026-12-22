import { ui } from '../content/ui';
import {
  formatAnnounceDateTime,
  formatComingShort,
  formatDayMonth,
  formatDayMonthYear,
  formatOpensDayAtTime,
  formatOpensLong,
  formatReleasedLong,
  formatReleasedShort,
} from './commerce/format';
import { sanityConfigured, sanityFetch } from './sanity/client';
import { serverEnv } from './server/env';

export type DisplayFlags = {
  showDropDates: boolean;
  showEditionNumbers: boolean;
  showEditionFilm: boolean;
};

export type DisplayRaw = {
  showDropDates?: boolean | null;
  showEditionNumbers?: boolean | null;
  showEditionFilm?: boolean | null;
} | null;

export const HIDDEN_DISPLAY: DisplayFlags = {
  showDropDates: false,
  showEditionNumbers: false,
  showEditionFilm: false,
};

/** Missing / unset booleans count as false. Only an explicit true turns a switch on. */
export function flagsFromDisplay(raw?: DisplayRaw): DisplayFlags {
  return {
    showDropDates: raw?.showDropDates === true,
    showEditionNumbers: raw?.showEditionNumbers === true,
    showEditionFilm: raw?.showEditionFilm === true,
  };
}

function envFlag(name: string): boolean | null {
  const v = serverEnv(name)?.trim().toLowerCase();
  if (!v) return null;
  if (v === '1' || v === 'true') return true;
  if (v === '0' || v === 'false') return false;
  return null;
}

/** Env wins when set, so a local test can flip one switch without touching Sanity. */
export function applyDisplayEnv(flags: DisplayFlags): DisplayFlags {
  return {
    showDropDates: envFlag('DISPLAY_SHOW_DROP_DATES') ?? flags.showDropDates,
    showEditionNumbers: envFlag('DISPLAY_SHOW_EDITION_NUMBERS') ?? flags.showEditionNumbers,
    showEditionFilm: envFlag('DISPLAY_SHOW_EDITION_FILM') ?? flags.showEditionFilm,
  };
}

export async function getDisplayFlags(): Promise<DisplayFlags> {
  let raw: DisplayRaw = null;
  if (sanityConfigured()) {
    try {
      raw = await sanityFetch<DisplayRaw>(`*[_id == "siteSettings"][0].display`);
    } catch {
      raw = null;
    }
  }
  return applyDisplayEnv(flagsFromDisplay(raw));
}

function asMs(now?: number | Date): number {
  if (now == null) return Date.now();
  return typeof now === 'number' ? now : now.getTime();
}

export function isUpcomingAt(opensAt: string | null | undefined, now?: number | Date): boolean {
  if (!opensAt) return false;
  const ms = Date.parse(opensAt);
  return !Number.isNaN(ms) && ms > asMs(now);
}

export type ReleaseStyle =
  | 'announceRest'
  | 'announceDateTime'
  | 'releasedShort'
  | 'releasedLong'
  | 'opensLong'
  | 'comingShort'
  | 'dayMonth'
  | 'dayMonthYear'
  | 'opensDayAtTime';

function datedLabel(opensAt: string, style: ReleaseStyle): string {
  switch (style) {
    case 'announceRest':
      return ` · drops ${formatAnnounceDateTime(opensAt)}`;
    case 'announceDateTime':
      return formatAnnounceDateTime(opensAt);
    case 'releasedShort':
      return formatReleasedShort(opensAt);
    case 'releasedLong':
      return formatReleasedLong(opensAt);
    case 'opensLong':
      return formatOpensLong(opensAt);
    case 'comingShort':
      return formatComingShort(opensAt);
    case 'dayMonth':
      return formatDayMonth(opensAt);
    case 'dayMonthYear':
      return formatDayMonthYear(opensAt);
    case 'opensDayAtTime':
      return formatOpensDayAtTime(opensAt);
  }
}

/**
 * Visible drop/release copy. Date formatters stay for the switch-on path;
 * when dates are hidden, upcoming copy is neutral and open copy drops the date.
 */
export function releaseLabel(
  opensAt: string | null | undefined,
  flags: DisplayFlags,
  now?: number | Date,
  style: ReleaseStyle = 'releasedShort',
): string {
  if (flags.showDropDates) {
    if (!opensAt) return '';
    return datedLabel(opensAt, style);
  }
  const upcoming = isUpcomingAt(opensAt, now);
  if (!upcoming) return '';
  if (style === 'announceRest') return ` · ${ui.display.comingSoonBar}`;
  if (style === 'comingShort' || style === 'dayMonth' || style === 'dayMonthYear') {
    return ui.display.comingSoon;
  }
  if (style === 'announceDateTime' || style === 'opensDayAtTime') return ui.display.comingSoon;
  return ui.display.releasedSoon;
}

export function priceRevealedCopy(flags: DisplayFlags): string {
  return flags.showDropDates ? ui.product.priceRevealed : ui.display.priceRevealedSoon;
}

const MONTH =
  'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';
const WEEKDAY = 'Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun';
const DATE_PHRASE = new RegExp(
  String.raw`(?:\b(?:${WEEKDAY})\s+)?\d{1,2}\s+(?:${MONTH})\b(?:\s+\d{4})?(?:\s*,?\s*(?:at\s+)?\d{1,2}:\d{2}\s*GMT)?|\b(?:${MONTH})\s+\d{1,2}(?:,?\s+\d{4})?`,
  'gi',
);

/** Visible CMS / order copy: drop dates and edition marks stay in the source, not on the page. */
export function visibleSiteCopy(text: string, flags: DisplayFlags): string {
  let out = text || '';
  if (!flags.showDropDates) {
    out = out.replace(DATE_PHRASE, '');
    out = out.replace(/\b(?:on|at)\s+(?=[.,]|$)/gi, '');
  }
  if (!flags.showEditionNumbers) {
    out = out.replace(/\s*·\s*N°\s*\d+(?:\s+of\s+\d+)?/gi, '');
    out = out.replace(/N°\s*\d+(?:\s*(?:,|and)\s*N°\s*\d+)*/gi, '');
    out = out.replace(/\bof\s+(?:\d+|five)\b/gi, '');
    out = out.replace(/,?\s*(?:five|5)\s+of each/gi, '');
    out = out.replace(/\b(?:Five|five|5)\s+pieces\b/g, '');
    out = out.replace(/\bEdition of\s+\d+\b/gi, '');
  }
  return out
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/\s*·\s*·\s*/g, ' · ')
    .replace(/^\s*·\s*|\s*·\s*$/g, '')
    .replace(/\s+\band\b\s*$/i, '')
    .replace(/\.{2,}/g, '.')
    .trim();
}
