import { describe, expect, it } from 'vitest';
import { renderProductText } from './prose';
import {
  hasProductText,
  resolveCare,
  resolveEditionText,
  resolveProductText,
  showSizeFitAccordion,
  singlePlainParagraph,
  sizeGuideHasValues,
} from './product-text';
import {
  careStringToBlocks,
  sizeTableLooksLikeText,
} from '../../../../studio/migrations/care-to-rich-text/transform';
import { editionStringToBlocks } from '../../../../studio/migrations/edition-to-rich-text/transform';

const SCREENSHOT =
  'COMPOSITION (hoodies) 70% Cotton, 30% Polyester CARE * Machine wash at 30°C on a gentle cycle. * Wash inside out with similar colors. * Do not bleach. * Do not tumble dry. * Lay flat to dry. * Iron at low temperature. * Do not iron directly on print.';

describe('renderProductText', () => {
  it('returns empty string for empty input', () => {
    expect(renderProductText(null)).toBe('');
    expect(renderProductText([])).toBe('');
  });

  it('renders paragraph, h4, lists, marks and escapes', () => {
    const html = renderProductText([
      {
        _type: 'block',
        style: 'h4',
        markDefs: [],
        children: [{ _type: 'span', text: 'Fit', marks: [] }],
      },
      {
        _type: 'block',
        style: 'normal',
        markDefs: [{ _key: 'l1', _type: 'link', href: '/client-care/shipping' }],
        children: [
          { _type: 'span', text: 'See ', marks: [] },
          { _type: 'span', text: 'guide', marks: ['em', 'l1'] },
          { _type: 'span', text: ' & ', marks: [] },
          { _type: 'span', text: 'more', marks: ['strong'] },
        ],
      },
      {
        _type: 'block',
        style: 'normal',
        listItem: 'bullet',
        level: 1,
        markDefs: [],
        children: [{ _type: 'span', text: 'One', marks: [] }],
      },
      {
        _type: 'block',
        style: 'normal',
        listItem: 'number',
        level: 1,
        markDefs: [{ _key: 'ext', _type: 'link', href: 'https://example.com' }],
        children: [{ _type: 'span', text: 'Out', marks: ['ext'] }],
      },
    ]);
    expect(html).toBe(
      '<h4>Fit</h4><p>See <a href="/client-care/shipping"><em>guide</em></a> &amp; <strong>more</strong></p><ul><li>One</li></ul><ol><li><a href="https://example.com" rel="noopener" target="_blank">Out</a></li></ol>',
    );
  });

  it('nests a level-2 bullet inside the previous item', () => {
    const html = renderProductText([
      {
        _type: 'block',
        style: 'normal',
        listItem: 'bullet',
        level: 1,
        markDefs: [],
        children: [{ _type: 'span', text: 'Parent', marks: [] }],
      },
      {
        _type: 'block',
        style: 'normal',
        listItem: 'bullet',
        level: 2,
        markDefs: [],
        children: [{ _type: 'span', text: 'Child', marks: [] }],
      },
    ]);
    expect(html).toBe('<ul><li>Parent<ul><li>Child</li></ul></li></ul>');
  });
});

describe('care fallback and accordion visibility', () => {
  it('wraps a plain care string as one paragraph', () => {
    const body = resolveCare(null, 'Wash inside out.');
    expect(body).toHaveLength(1);
    expect(renderProductText(body)).toBe('<p>Wash inside out.</p>');
  });

  it('prefers careText over the old string', () => {
    const rich = resolveCare(
      [
        {
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{ _type: 'span', text: 'Rich', marks: [] }],
        },
      ],
      'Old',
    );
    expect(renderProductText(rich)).toBe('<p>Rich</p>');
  });

  it('wraps a leftover edition string and prefers the piece override', () => {
    expect(renderProductText(resolveEditionText('Five pieces exist.', 'Default'))).toBe(
      '<p>Five pieces exist.</p>',
    );
    expect(renderProductText(resolveEditionText(null, 'Default edition copy.'))).toBe(
      '<p>Default edition copy.</p>',
    );
    const rich = resolveEditionText(
      [
        {
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{ _type: 'span', text: 'Rich edition', marks: [] }],
        },
      ],
      'Old',
    );
    expect(renderProductText(rich)).toBe('<p>Rich edition</p>');
  });

  it('keeps a leftover company-details string as one plain paragraph', () => {
    const plain = resolveProductText(' NEVMA LIMITED  LONDON ');
    expect(singlePlainParagraph(plain)).toBe('NEVMA LIMITED  LONDON');
    expect(renderProductText(plain)).toBe('<p>NEVMA LIMITED  LONDON</p>');
    const rich = resolveProductText([
      {
        _type: 'block',
        style: 'normal',
        markDefs: [],
        children: [{ _type: 'span', text: 'NEVMA LIMITED', marks: ['strong'] }],
      },
    ]);
    expect(singlePlainParagraph(rich)).toBeNull();
    expect(renderProductText(rich)).toBe('<p><strong>NEVMA LIMITED</strong></p>');
  });

  it('hides size-and-fit when text and table are empty', () => {
    expect(showSizeFitAccordion(null, { rows: [] })).toBe(false);
    expect(sizeGuideHasValues({ rows: [{ label: '', values: [''] }] })).toBe(false);
    expect(sizeGuideHasValues({ rows: [{ label: 'Chest', values: ['52'] }] })).toBe(true);
    expect(hasProductText(null)).toBe(false);
  });
});

describe('editionStringToBlocks', () => {
  it('turns each leftover edition line into a paragraph', () => {
    const blocks = editionStringToBlocks(
      'Individually numbered. Strictly limited.\nEach piece is part of an exclusive release, designed to be collected, worn and remembered.',
    );
    expect(blocks).toHaveLength(2);
    expect(blocks[0]?.children[0]?.text).toBe('Individually numbered. Strictly limited.');
    expect(blocks[1]?.children[0]?.text).toBe(
      'Each piece is part of an exclusive release, designed to be collected, worn and remembered.',
    );
  });
});

describe('careStringToBlocks', () => {
  it('turns the screenshot care string into Composition, Care and 7 bullets', () => {
    const blocks = careStringToBlocks(SCREENSHOT);
    expect(blocks[0]).toMatchObject({ style: 'h4', children: [{ text: 'Composition' }] });
    expect(blocks[1]?.children[0]?.text).toContain('(hoodies) 70% Cotton, 30% Polyester');
    expect(blocks[2]).toMatchObject({ style: 'h4', children: [{ text: 'Care' }] });
    const bullets = blocks.filter((b) => b.listItem === 'bullet');
    expect(bullets).toHaveLength(7);
    expect(bullets[0]?.children[0]?.text).toBe('Machine wash at 30°C on a gentle cycle.');
    expect(bullets[6]?.children[0]?.text).toBe('Do not iron directly on print.');
  });

  it('flags a one-row size table whose cells are not numbers', () => {
    expect(sizeTableLooksLikeText({ rows: [{ label: 'Fit', values: ['Runs small'] }] })).toBe(true);
    expect(sizeTableLooksLikeText({ rows: [{ label: 'Chest', values: ['52', '56'] }] })).toBe(false);
    expect(sizeTableLooksLikeText({ rows: [{ label: 'Chest', values: ['[54]', '[57]'] }] })).toBe(false);
    expect(
      sizeTableLooksLikeText({
        rows: [{ label: 'SIZE AND FIT', values: ['FDSDFDS', 'SFSDF', 'SFSDF'] }],
      }),
    ).toBe(true);
  });
});
