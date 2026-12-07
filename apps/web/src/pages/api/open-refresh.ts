import type { APIRoute } from 'astro';
import { sanityConfigured, sanityFetch } from '../../lib/sanity/client';
import { purgePaths } from '../../lib/server/revalidate';

/**
 * Public: when a countdown hits zero, purge ISR for that path if it is now open.
 * No secret — only paths whose open time has passed are purged.
 */
export const POST: APIRoute = async ({ request }) => {
  let body: { path?: string };
  try {
    body = (await request.json()) as { path?: string };
  } catch {
    return Response.json({ ok: false, error: 'invalid_json' }, { status: 400 });
  }
  const path = String(body.path || '').split('?')[0].split('#')[0];

  if (path === '/' || path === '') {
    await purgePaths(['/', '/pieces']);
    return Response.json({ ok: true, revalidated: ['/', '/pieces'] });
  }

  const piece = path.match(/^\/pieces\/([\w-]+)\/?$/);
  if (piece) {
    const handle = piece[1]!;
    if (!sanityConfigured()) {
      return Response.json({ ok: true, skipped: true });
    }
    const row = await sanityFetch<{
      opensAt?: string;
      dropSlug?: string;
    } | null>(
      `*[
        _type == "piece" &&
        coalesce(product->store.slug.current, handle.current) == $handle
      ][0]{
        "opensAt": select(
          defined(opensAt) && defined(drop->opensAt) && opensAt > drop->opensAt => opensAt,
          drop->opensAt
        ),
        "dropSlug": drop->slug.current
      }`,
      { handle },
    );
    const opens = row?.opensAt ? Date.parse(row.opensAt) : NaN;
    if (!Number.isFinite(opens) || opens > Date.now()) {
      return Response.json({ ok: false, reason: 'not_open' }, { status: 409 });
    }
    const paths = ['/', `/pieces/${handle}`, '/pieces'];
    if (row?.dropSlug) paths.push(`/drops/${row.dropSlug}`);
    await purgePaths(paths);
    return Response.json({ ok: true, revalidated: paths });
  }

  return Response.json({ ok: false, error: 'unsupported_path' }, { status: 400 });
};
