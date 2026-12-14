import type { SendEmailInput } from '../resend';
import type { PieceCommerce } from '../../commerce/types';

export type WaitingPreorder = {
  _id: string;
  email: string;
  size: string | null;
  variantGid?: string | null;
  pieceTitle: string;
  colour: string;
  handle: string;
  firstName?: string;
};

export type PreorderPieceGroup = {
  pieceId: string;
  handle: string;
  title: string;
  colour: string;
  opensAt?: string | null;
  preorders: WaitingPreorder[];
};

export type ProcessPreordersDeps = {
  now: Date;
  siteUrl: string;
  listWaitingGroups: () => Promise<PreorderPieceGroup[]>;
  getPiece: (handle: string) => Promise<PieceCommerce | null>;
  isUpcoming: (piece: PieceCommerce, opensAt: string | null | undefined, nowMs: number) => boolean;
  logAlertOnce: (kind: 'preorder-available', slug: string) => Promise<boolean>;
  markNotified: (id: string, notifiedAt: string) => Promise<void>;
  sendEmail: (input: SendEmailInput) => Promise<unknown>;
  renderAvailable: (input: {
    pieceTitle: string;
    colour: string;
    size: string;
    url: string;
  }) => { subject: string; text: string; html: string };
  log?: (message: string) => void;
};

export type ProcessPreordersResult = {
  pieces: number;
  emailed: number;
  skippedUpcoming: number;
};

export async function processPreorders(deps: ProcessPreordersDeps): Promise<ProcessPreordersResult> {
  const groups = await deps.listWaitingGroups();
  const result: ProcessPreordersResult = { pieces: groups.length, emailed: 0, skippedUpcoming: 0 };
  const nowMs = deps.now.getTime();

  for (const g of groups) {
    const live = await deps.getPiece(g.handle);
    if (!live || deps.isUpcoming(live, g.opensAt, nowMs)) {
      result.skippedUpcoming += 1;
      continue;
    }

    const stockBySize = new Map(live.variants.map((v) => [v.size, v.quantityAvailable] as const));

    for (const po of g.preorders) {
      const size = po.size;
      if (!size) continue;
      const qty = stockBySize.get(size) ?? 0;
      if (qty <= 0) continue;

      const first = await deps.logAlertOnce('preorder-available', po._id);
      if (!first) continue;

      const url = `${deps.siteUrl}/pieces/${g.handle}?size=${encodeURIComponent(size)}`;
      const mail = deps.renderAvailable({
        pieceTitle: po.pieceTitle || g.title,
        colour: po.colour || g.colour,
        size,
        url,
      });
      await deps.sendEmail({ to: po.email, ...mail }).catch((err) => {
        deps.log?.(
          `email fail ${po._id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
      await deps.markNotified(po._id, deps.now.toISOString());
      result.emailed += 1;
    }
  }

  return result;
}

export type OrderLine = {
  email?: string;
  variantGid?: string;
  handle?: string;
  size?: string;
  orderName?: string;
};

export type MarkPurchasedDeps = {
  now: Date;
  findMatching: (line: OrderLine) => Promise<{ _id: string }[]>;
  markPurchased: (id: string, purchasedAt: string, orderName: string) => Promise<void>;
};

export async function markPreordersPurchased(
  lines: OrderLine[],
  deps: MarkPurchasedDeps,
): Promise<number> {
  let n = 0;
  const seen = new Set<string>();
  for (const line of lines) {
    const matches = await deps.findMatching(line);
    for (const m of matches) {
      if (seen.has(m._id)) continue;
      seen.add(m._id);
      await deps.markPurchased(m._id, deps.now.toISOString(), line.orderName || '');
      n += 1;
    }
  }
  return n;
}
