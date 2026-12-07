import { renderDropOpen, renderPieceOpen } from '../../../emails/templates';
import type { SendEmailInput } from '../resend';
import type { EditionState } from '../../commerce/types';

export type OpenDrop = {
  _id: string;
  code: string;
  name: string;
  slug: string;
  opensAt: string;
  /** Pieces whose effective open date has passed (excludes later-scheduled pieces). */
  pieceIds: string[];
};

export type NotifySubmission = {
  _id: string;
  email: string;
};

export type OpeningPiece = {
  _id: string;
  title: string;
  handle: string;
  opensAt: string;
  dropSlug?: string;
};

export type DropsJobDeps = {
  now: Date;
  siteUrl: string;
  listOpenedDrops: (nowIso: string) => Promise<OpenDrop[]>;
  listNotifySubs: (dropId: string, pieceIds: string[]) => Promise<NotifySubmission[]>;
  listOpeningPieces: (nowIso: string) => Promise<OpeningPiece[]>;
  listPieceNotifySubs: (pieceId: string) => Promise<NotifySubmission[]>;
  editionStateOf: (handle: string) => Promise<EditionState | null>;
  logAlertOnce: (
    kind: 'drop-open' | 'piece-open',
    slug: string,
    extra?: { recipients?: number; dropId?: string; pieceId?: string },
  ) => Promise<boolean>;
  deleteByIds: (ids: string[]) => Promise<number>;
  sendEmail: (input: SendEmailInput) => Promise<unknown>;
  revalidate: (paths: string[]) => Promise<void>;
  log?: (message: string) => void;
};

export type DropsJobResult = {
  checked: number;
  alerted: string[];
  emailed: number;
  deleted: number;
  piecesChecked: number;
  piecesAlerted: string[];
};

export async function runDropsJob(deps: DropsJobDeps): Promise<DropsJobResult> {
  const nowIso = deps.now.toISOString();
  const drops = await deps.listOpenedDrops(nowIso);
  const result: DropsJobResult = {
    checked: drops.length,
    alerted: [],
    emailed: 0,
    deleted: 0,
    piecesChecked: 0,
    piecesAlerted: [],
  };

  for (const drop of drops) {
    if (!drop.slug) continue;

    const subs = await deps.listNotifySubs(drop._id, drop.pieceIds || []);
    const emails = [
      ...new Set(subs.map((s) => s.email.trim().toLowerCase()).filter(Boolean)),
    ];

    const first = await deps.logAlertOnce('drop-open', drop.slug, {
      recipients: emails.length,
      dropId: drop._id,
    });
    if (!first) continue;

    const url = `${deps.siteUrl.replace(/\/$/, '')}/drops/${drop.slug}`;
    const mail = renderDropOpen(drop.code, drop.name, url);

    try {
      for (const email of emails) {
        await deps.sendEmail({ to: email, ...mail });
        result.emailed += 1;
      }
    } catch (err) {
      // Allow the next cron to retry if Resend was misconfigured.
      await deps.deleteByIds([`alert.drop-open.${drop.slug}`]);
      throw err;
    }

    const ids = subs.map((s) => s._id);
    if (ids.length) result.deleted += await deps.deleteByIds(ids);

    result.alerted.push(drop.slug);
    await deps.revalidate(['/', `/drops/${drop.slug}`, '/pieces']);
  }

  const pieces = await deps.listOpeningPieces(nowIso);
  result.piecesChecked = pieces.length;

  for (const piece of pieces) {
    if (!piece.handle) continue;

    const state = await deps.editionStateOf(piece.handle);
    if (state !== 'available' && state !== 'last-piece') {
      deps.log?.(
        `piece-open wait: ${piece.handle} effective ${piece.opensAt} but edition=${state ?? 'null'}`,
      );
      continue;
    }

    const subs = await deps.listPieceNotifySubs(piece._id);
    const emails = [
      ...new Set(subs.map((s) => s.email.trim().toLowerCase()).filter(Boolean)),
    ];

    const first = await deps.logAlertOnce('piece-open', piece.handle, {
      recipients: emails.length,
      pieceId: piece._id,
    });
    if (!first) continue;

    const url = `${deps.siteUrl.replace(/\/$/, '')}/pieces/${piece.handle}`;
    const mail = renderPieceOpen(piece.title, url);

    try {
      for (const email of emails) {
        await deps.sendEmail({ to: email, ...mail });
        result.emailed += 1;
      }
    } catch (err) {
      await deps.deleteByIds([`alert.piece-open.${piece.handle}`]);
      throw err;
    }

    const ids = subs.map((s) => s._id);
    if (ids.length) result.deleted += await deps.deleteByIds(ids);

    result.piecesAlerted.push(piece.handle);
    const paths = ['/', `/pieces/${piece.handle}`, '/pieces'];
    if (piece.dropSlug) paths.push(`/drops/${piece.dropSlug}`);
    await deps.revalidate(paths);
  }

  return result;
}
