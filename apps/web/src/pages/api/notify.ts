import type { APIRoute } from 'astro';
import { handleNotify } from '../../lib/server/form-handlers';
import { isCommerceMock } from '../../lib/server/env';
import { sanityFetch } from '../../lib/sanity/client';

export const POST: APIRoute = async ({ request }) => {
  return handleNotify(request, {
    lookupDrop: async (dropId) => {
      if (isCommerceMock()) return null;
      try {
        return await sanityFetch<{ code: string; name: string } | null>(
          `*[_type == "drop" && _id == $id][0]{code, name}`,
          { id: dropId },
        );
      } catch {
        return null;
      }
    },
    lookupPiece: async (pieceId) => {
      if (isCommerceMock()) return null;
      try {
        return await sanityFetch<{
          title: string;
          handle: string;
          opensAt: string | null;
        } | null>(
          `*[_type == "piece" && _id == $id][0]{
            title,
            "handle": coalesce(product->store.slug.current, handle.current),
            "opensAt": select(
              defined(opensAt) && defined(drop->opensAt) && opensAt > drop->opensAt => opensAt,
              drop->opensAt
            )
          }`,
          { id: pieceId },
        );
      } catch {
        return null;
      }
    },
    resolvePieceId: async (handle) => {
      if (isCommerceMock()) return null;
      try {
        return await sanityFetch<string | null>(
          `*[
            _type == "piece" &&
            coalesce(product->store.slug.current, handle.current) == $handle
          ][0]._id`,
          { handle },
        );
      } catch {
        return null;
      }
    },
  });
};
