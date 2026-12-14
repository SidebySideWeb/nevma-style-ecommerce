import type { APIRoute } from 'astro';
import {
  handleInventoryUpdate,
  handleOrderCreate,
  handleProductUpdate,
  verifyShopifyHmac,
} from '../../../lib/server/shopify-webhook';

export const POST: APIRoute = async ({ request }) => {
  const raw = await request.text();
  const hmac = request.headers.get('x-shopify-hmac-sha256');
  if (!verifyShopifyHmac(raw, hmac)) {
    return new Response('invalid hmac', { status: 401 });
  }

  const topic = (request.headers.get('x-shopify-topic') || '').toLowerCase();
  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return new Response('invalid json', { status: 400 });
  }

  if (topic === 'inventory_levels/update') {
    const result = await handleInventoryUpdate(
      payload as { inventory_item_id?: number | string; available?: number },
    );
    return Response.json({ ok: true, ...result });
  }

  if (topic === 'products/update') {
    const result = await handleProductUpdate(
      payload as { admin_graphql_api_id?: string; handle?: string },
    );
    return Response.json({ ok: true, ...result });
  }

  if (topic === 'orders/create') {
    const result = await handleOrderCreate(
      payload as {
        name?: string;
        email?: string;
        customer?: { email?: string };
        line_items?: {
          variant_id?: number | string;
          variant_title?: string;
        }[];
      },
    );
    return Response.json({ ok: true, ...result });
  }

  return Response.json({ ok: true, ignored: topic });
};
