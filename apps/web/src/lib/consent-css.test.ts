import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));

describe('cookie consent overlay CSS', () => {
  it('loads the bag-drawer overlay on every page', () => {
    const css = readFileSync(join(here, '../styles/consent.css'), 'utf8');
    const base = readFileSync(join(here, '../layouts/Base.astro'), 'utf8');
    expect(css).toContain('.s-drw{position:fixed');
    expect(css).toContain('.s-shade{position:fixed');
    expect(css).toContain('.s-switch{position:relative');
    expect(base).toContain("consent.css?url");
    expect(base).toContain('href={consentHref}');
    const footer = readFileSync(join(here, '../components/chrome/Footer.astro'), 'utf8');
    expect(footer).toContain('data-consent-open');
    expect(footer).toContain('ui.care.cookieSettings');
  });
});
