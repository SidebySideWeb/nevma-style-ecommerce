/** Light phone normalise: keep E.164 when parseable; default region GR. */

export function normalisePhone(raw: string, defaultRegion = 'GR'): { display: string; e164: string | null } {
  const display = raw.trim();
  const digits = display.replace(/[^\d+]/g, '');
  if (!digits) return { display, e164: null };

  if (digits.startsWith('+')) {
    const n = '+' + digits.slice(1).replace(/\D/g, '');
    return { display, e164: n.length >= 8 ? n : null };
  }

  const only = digits.replace(/\D/g, '');
  if (defaultRegion === 'GR') {
    if (only.startsWith('30') && only.length >= 10) return { display, e164: `+${only}` };
    if (only.startsWith('0') && only.length >= 10) return { display, e164: `+30${only.slice(1)}` };
    if (only.length === 10) return { display, e164: `+30${only}` };
  }
  return { display, e164: only.length >= 8 ? `+${only}` : null };
}
