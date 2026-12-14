/** Pure aggregation for the Studio Preorders report (also used by export builders). */

export type PreorderStatus = 'waiting' | 'notified' | 'purchased' | 'cancelled';

export type PreorderRow = {
  _id: string;
  createdAt?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  pieceTitle?: string;
  colour?: string;
  size?: string | null;
  handle?: string;
  dropCode?: string;
  status?: PreorderStatus;
  orderName?: string;
};

export type SummaryCell = {
  pieceTitle: string;
  colour: string;
  size: string;
  handle: string;
  waiting: number;
  notified: number;
  purchased: number;
  cancelled: number;
  total: number;
  conversionPct: number | null;
};

const STATUS: PreorderStatus[] = ['waiting', 'notified', 'purchased', 'cancelled'];

export function aggregatePreorders(
  rows: PreorderRow[],
  sizeOrder: string[] = [],
): { summary: SummaryCell[]; totals: Omit<SummaryCell, 'pieceTitle' | 'colour' | 'size' | 'handle'> } {
  const map = new Map<string, SummaryCell>();

  for (const r of rows) {
    const pieceTitle = r.pieceTitle || '(untitled)';
    const colour = r.colour || '';
    const size = r.size || '—';
    const handle = r.handle || '';
    const key = `${handle}\0${colour}\0${size}`;
    let cell = map.get(key);
    if (!cell) {
      cell = {
        pieceTitle,
        colour,
        size,
        handle,
        waiting: 0,
        notified: 0,
        purchased: 0,
        cancelled: 0,
        total: 0,
        conversionPct: null,
      };
      map.set(key, cell);
    }
    const st = (STATUS.includes(r.status as PreorderStatus) ? r.status : 'waiting') as PreorderStatus;
    cell[st] += 1;
    cell.total += 1;
  }

  const summary = [...map.values()].sort((a, b) => {
    const t = a.pieceTitle.localeCompare(b.pieceTitle) || a.colour.localeCompare(b.colour);
    if (t) return t;
    const ai = sizeOrder.indexOf(a.size);
    const bi = sizeOrder.indexOf(b.size);
    if (ai >= 0 || bi >= 0) return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
    return a.size.localeCompare(b.size);
  });

  for (const c of summary) {
    c.conversionPct = c.notified > 0 ? Math.round((c.purchased / c.notified) * 1000) / 10 : null;
  }

  const totals = summary.reduce(
    (acc, c) => {
      acc.waiting += c.waiting;
      acc.notified += c.notified;
      acc.purchased += c.purchased;
      acc.cancelled += c.cancelled;
      acc.total += c.total;
      return acc;
    },
    { waiting: 0, notified: 0, purchased: 0, cancelled: 0, total: 0, conversionPct: null as number | null },
  );
  totals.conversionPct =
    totals.notified > 0 ? Math.round((totals.purchased / totals.notified) * 1000) / 10 : null;

  return { summary, totals };
}

export function preordersToCsv(rows: PreorderRow[]): string {
  const header = [
    'Date',
    'First name',
    'Last name',
    'Email',
    'Phone',
    'Piece',
    'Colour',
    'Size',
    'Drop',
    'Status',
    'Order',
  ];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.createdAt || '',
        r.firstName || '',
        r.lastName || '',
        r.email || '',
        r.phone || '',
        r.pieceTitle || '',
        r.colour || '',
        r.size || '',
        r.dropCode || '',
        r.status || '',
        r.orderName || '',
      ]
        .map(csvEscape)
        .join(','),
    );
  }
  return '\uFEFF' + lines.join('\r\n');
}

function csvEscape(v: string): string {
  if (/[",\r\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

export function summarySheetRows(
  summary: SummaryCell[],
  totals: ReturnType<typeof aggregatePreorders>['totals'],
): (string | number)[][] {
  const head = [
    'Piece',
    'Colour',
    'Size',
    'Waiting',
    'Notified',
    'Purchased',
    'Cancelled',
    'Total',
    'Conversion %',
  ];
  const body = summary.map((c) => [
    c.pieceTitle,
    c.colour,
    c.size,
    c.waiting,
    c.notified,
    c.purchased,
    c.cancelled,
    c.total,
    c.conversionPct ?? '',
  ]);
  body.push([
    'TOTAL',
    '',
    '',
    totals.waiting,
    totals.notified,
    totals.purchased,
    totals.cancelled,
    totals.total,
    totals.conversionPct ?? '',
  ]);
  return [head, ...body];
}

export function detailSheetRows(rows: PreorderRow[]): (string | number)[][] {
  return [
    [
      'Date',
      'First name',
      'Last name',
      'Email',
      'Phone',
      'Piece',
      'Colour',
      'Size',
      'Drop',
      'Status',
      'Order',
    ],
    ...rows.map((r) => [
      r.createdAt || '',
      r.firstName || '',
      r.lastName || '',
      r.email || '',
      r.phone || '',
      r.pieceTitle || '',
      r.colour || '',
      r.size || '',
      r.dropCode || '',
      r.status || '',
      r.orderName || '',
    ]),
  ];
}
