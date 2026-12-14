import { describe, expect, it } from 'vitest';
import {
  aggregatePreorders,
  detailSheetRows,
  preordersToCsv,
  summarySheetRows,
  type PreorderRow,
} from './report';

const rows: PreorderRow[] = [
  {
    _id: '1',
    pieceTitle: 'Tee',
    colour: 'Black',
    size: 'M',
    handle: 'tee-black',
    status: 'waiting',
    email: 'a@ex.com',
    firstName: 'Άννα',
  },
  {
    _id: '2',
    pieceTitle: 'Tee',
    colour: 'Black',
    size: 'M',
    handle: 'tee-black',
    status: 'notified',
  },
  {
    _id: '3',
    pieceTitle: 'Tee',
    colour: 'Black',
    size: 'M',
    handle: 'tee-black',
    status: 'purchased',
  },
  {
    _id: '4',
    pieceTitle: 'Tee',
    colour: 'Black',
    size: 'L',
    handle: 'tee-black',
    status: 'waiting',
  },
];

describe('aggregatePreorders', () => {
  it('groups by piece/colour/size and computes conversion', () => {
    const { summary, totals } = aggregatePreorders(rows, ['S', 'M', 'L']);
    expect(summary).toHaveLength(2);
    const m = summary.find((c) => c.size === 'M')!;
    expect(m.waiting).toBe(1);
    expect(m.notified).toBe(1);
    expect(m.purchased).toBe(1);
    expect(m.conversionPct).toBe(100);
    expect(totals.total).toBe(4);
  });
});

describe('exports', () => {
  it('csv has BOM and Greek name', () => {
    const csv = preordersToCsv(rows);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Άννα');
  });

  it('sheet builders include headers', () => {
    const { summary, totals } = aggregatePreorders(rows);
    expect(summarySheetRows(summary, totals)[0]?.[0]).toBe('Piece');
    expect(detailSheetRows(rows)[0]?.[0]).toBe('Date');
  });
});
