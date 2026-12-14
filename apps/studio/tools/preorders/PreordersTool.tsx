import { useCallback, useEffect, useMemo, useState } from 'react';
import { useClient } from 'sanity';
import writeXlsxFile from 'write-excel-file/browser';
import {
  aggregatePreorders,
  detailSheetRows,
  preordersToCsv,
  summarySheetRows,
  type PreorderRow,
} from './aggregate';

const API = '2026-10-01';

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function PreordersTool() {
  const client = useClient({ apiVersion: API });
  const [rows, setRows] = useState<PreorderRow[]>([]);
  const [status, setStatus] = useState('waiting,notified');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const statuses = status.split(',').filter(Boolean);
      const data = await client.fetch<PreorderRow[]>(
        `*[_type == "preorder" && status in $statuses] | order(createdAt desc) {
          _id, createdAt, firstName, lastName, email, phone, pieceTitle, colour, size, handle, dropCode, status, orderName
        }`,
        { statuses },
      );
      setRows(data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [client, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((r) =>
      [r.firstName, r.lastName, r.email, r.phone, r.pieceTitle, r.colour, r.size, r.orderName]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }, [rows, q]);

  const { summary, totals } = useMemo(() => aggregatePreorders(filtered), [filtered]);

  const stamp = new Date().toISOString().slice(0, 10);
  const baseName = `nevma-style-preorders-${stamp}`;

  async function exportXlsx() {
    const summaryRows = summarySheetRows(summary, totals);
    const detail = detailSheetRows(filtered);
    const toCells = (table: (string | number)[][]) =>
      table.map((row) => row.map((value) => ({ value })));
    await writeXlsxFile([toCells(summaryRows), toCells(detail)], {
      sheets: ['Summary', 'Preorders'],
      fileName: `${baseName}.xlsx`,
    });
  }

  function exportCsv() {
    const csv = preordersToCsv(filtered);
    downloadBlob(`${baseName}.csv`, new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  }

  const th: React.CSSProperties = {
    textAlign: 'left',
    padding: '6px 8px',
    borderBottom: '1px solid #ddd',
  };
  const td: React.CSSProperties = { padding: '6px 8px' };

  return (
    <div style={{ padding: 24, minHeight: '100%', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <strong style={{ fontSize: 18 }}>Preorders report</strong>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => void exportXlsx()}>
            Export .xlsx
          </button>
          <button type="button" onClick={exportCsv}>
            Export .csv
          </button>
          <button type="button" onClick={() => void load()} disabled={loading}>
            Refresh
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          Status
          <select value={status} onChange={(e) => setStatus(e.currentTarget.value)}>
            <option value="waiting,notified">Waiting + notified</option>
            <option value="waiting">Waiting</option>
            <option value="notified">Notified</option>
            <option value="purchased">Purchased</option>
            <option value="cancelled">Cancelled</option>
            <option value="waiting,notified,purchased,cancelled">All</option>
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 220 }}>
          Search
          <input
            value={q}
            onChange={(e) => setQ(e.currentTarget.value)}
            placeholder="Name, email, piece…"
          />
        </label>
      </div>

      {error ? <p style={{ color: '#b00020' }}>{error}</p> : null}

      <h3>Summary</h3>
      <div style={{ overflowX: 'auto', marginBottom: 24 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr>
              {['Piece', 'Colour', 'Size', 'Waiting', 'Notified', 'Purchased', 'Cancelled', 'Total', 'Conv %'].map(
                (h) => (
                  <th key={h} style={th}>
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {summary.map((c) => (
              <tr key={`${c.handle}-${c.colour}-${c.size}`}>
                <td style={td}>{c.pieceTitle}</td>
                <td style={td}>{c.colour}</td>
                <td style={td}>{c.size}</td>
                <td style={td}>{c.waiting}</td>
                <td style={td}>{c.notified}</td>
                <td style={td}>{c.purchased}</td>
                <td style={td}>{c.cancelled}</td>
                <td style={td}>{c.total}</td>
                <td style={td}>{c.conversionPct ?? '—'}</td>
              </tr>
            ))}
            <tr>
              <td style={{ ...td, fontWeight: 600 }} colSpan={3}>
                TOTAL
              </td>
              <td style={{ ...td, fontWeight: 600 }}>{totals.waiting}</td>
              <td style={{ ...td, fontWeight: 600 }}>{totals.notified}</td>
              <td style={{ ...td, fontWeight: 600 }}>{totals.purchased}</td>
              <td style={{ ...td, fontWeight: 600 }}>{totals.cancelled}</td>
              <td style={{ ...td, fontWeight: 600 }}>{totals.total}</td>
              <td style={{ ...td, fontWeight: 600 }}>{totals.conversionPct ?? '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>Detail ({filtered.length})</h3>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr>
              {['Date', 'Name', 'Email', 'Phone', 'Piece', 'Colour', 'Size', 'Status', 'Order'].map((h) => (
                <th key={h} style={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r._id}>
                <td style={td}>{r.createdAt?.slice(0, 10) || ''}</td>
                <td style={td}>{[r.firstName, r.lastName].filter(Boolean).join(' ')}</td>
                <td style={td}>{r.email}</td>
                <td style={td}>{r.phone}</td>
                <td style={td}>{r.pieceTitle}</td>
                <td style={td}>{r.colour}</td>
                <td style={td}>{r.size}</td>
                <td style={td}>{r.status}</td>
                <td style={td}>{r.orderName || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default PreordersTool;
