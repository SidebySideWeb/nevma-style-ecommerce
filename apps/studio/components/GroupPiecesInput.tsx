import { useEffect, useState } from 'react';
import { useClient, useFormValue, type StringInputProps } from 'sanity';
import { sortByDestination } from '../../web/src/lib/piece-groups';

type Row = { _id: string; title?: string; destination?: string; number?: number };

/** Read-only list of pieces whose group points at this document. */
export function GroupPiecesInput(_props: StringInputProps) {
  const id = String(useFormValue(['_id']) || '').replace(/^drafts\./, '');
  const client = useClient({ apiVersion: '2026-10-01' });
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    client
      .fetch<Row[]>(
        '*[_type == "piece" && group._ref == $id && !(_id in path("drafts.**"))] | order(number asc){_id, title, destination, number}',
        { id },
      )
      .then((data) => {
        if (!cancelled) setRows(sortByDestination(data || [], (row) => row.destination || row.title));
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, [client, id]);

  if (!rows.length) {
    return <p style={{ margin: 0, color: '#6b6b6b' }}>No published pieces use this group yet.</p>;
  }

  return (
    <ul style={{ margin: 0, paddingLeft: 18 }}>
      {rows.map((row) => (
        <li key={row._id}>
          {row.number != null ? `N° ${String(row.number).padStart(2, '0')} · ` : ''}
          {row.title || row._id}
          {row.destination ? ` · ${row.destination}` : ''}
        </li>
      ))}
    </ul>
  );
}
