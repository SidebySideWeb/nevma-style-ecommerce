import type { APIRoute } from 'astro';
import { authorizeCron } from '../../../lib/server/cron-auth';
import { flushStudioRevalidate } from '../../../lib/server/studio-revalidate';

export const GET: APIRoute = async ({ request }) => {
  if (!authorizeCron(request)) {
    return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }
  try {
    const result = await flushStudioRevalidate();
    return Response.json({ ok: true, ...result });
  } catch {
    return Response.json({ ok: false, error: 'flush_failed' }, { status: 500 });
  }
};

export const POST = GET;
