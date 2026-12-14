import type { APIRoute } from 'astro';
import { handlePreorder } from '../../lib/server/form-handlers';
import { sanityConfigured, sanityFetch } from '../../lib/sanity/client';
import { createCommerceProvider } from '../../lib/commerce/provider';
import { describeEdition, mergeEditionSize } from '../../lib/commerce/edition';
import { nowMs } from '../../lib/now';
import type { PreorderPieceLookup } from '../../lib/server/form-handlers';
import { sizesFromConnect, mergePieceSizes } from '../../lib/preorder/sizes';

export const POST: APIRoute = async ({ request }) => {
  return handlePreorder(request, {
    lookupPreorderPiece: async (pieceId) => {
      if (!sanityConfigured()) return null;
      type Row = {
        _id: string;
        title?: string;
        handle?: string;
        colour?: string;
        reference?: string;
        editionSize?: number | null;
        opensAt?: string;
        sizeGuide?: { sizes?: string[] } | null;
        drop?: { _id?: string; code?: string; opensAt?: string } | null;
        connectSizes?: {
          options?: { name?: string; values?: string[] }[] | null;
          variants?: {
            gid?: string;
            title?: string;
            option1?: string;
            option2?: string;
            option3?: string;
            isDeleted?: boolean;
          }[] | null;
        } | null;
      };
      const row = await sanityFetch<Row | null>(
        `*[_type == "piece" && _id == $id][0]{
          _id, title, colour, reference, editionSize, sizeGuide,
          "handle": coalesce(product->store.slug.current, handle.current),
          "opensAt": select(
            defined(opensAt) && defined(drop->opensAt) && opensAt > drop->opensAt => opensAt,
            drop->opensAt
          ),
          drop->{_id, code, opensAt},
          "connectSizes": product->store{
            options[]{name, values},
            "variants": variants[]->store{gid, title, option1, option2, option3, isDeleted}
          }
        }`,
        { id: pieceId },
      );
      if (!row?.title || !row.handle || !row.drop?.code) return null;

      let storefront: { size: string; variantId: string }[] = [];
      let commerceUpcoming = true;
      try {
        const provider = createCommerceProvider();
        const live = await provider.getPiece(row.handle);
        if (live) {
          storefront = live.variants.map((v) => ({ size: v.size, variantId: v.id }));
          const edition = describeEdition(
            {
              ...live,
              editionSize: mergeEditionSize(row.editionSize, live.editionSize),
            },
            row.opensAt,
            nowMs(),
          );
          commerceUpcoming = edition.state === 'upcoming';
        }
      } catch {
        /* treat as upcoming if commerce fails */
      }

      const sizes = mergePieceSizes({
        storefront,
        connect: sizesFromConnect(row.connectSizes?.options, row.connectSizes?.variants),
        guide: row.sizeGuide?.sizes || [],
      });

      const out: PreorderPieceLookup = {
        title: row.title,
        handle: row.handle,
        colour: row.colour || '',
        reference: row.reference || '',
        dropId: row.drop._id,
        dropCode: row.drop.code,
        opensAt: row.opensAt || null,
        upcoming: commerceUpcoming,
        href: `/pieces/${row.handle}`,
        allowedSizes: sizes.map((s) => s.size),
      };
      return out;
    },
  });
};
