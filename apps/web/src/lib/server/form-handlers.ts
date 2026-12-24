import {
  clientIp,
  formError,
  formSuccess,
  parseForm,
  wantsJson,
} from './http';
import { isCommerceMock, serverEnv } from './env';
import { createSubmission, upsertPreorder } from './sanity-write';
import { rateLimit } from './ratelimit';
import { verifyTurnstile } from './turnstile';
import { sendEmail } from './resend';
import {
  contactSchema,
  isHoneypot,
  notifySchema,
  parseBody,
  preorderSchema,
  subscribeSchema,
  truthyFlag,
  turnstileTokenOf,
} from './forms';
import {
  renderContactCare,
  renderContactConfirm,
  renderNewsletterConfirm,
  renderNotifyConfirm,
  renderPieceNotifyConfirm,
  renderPreorderConfirm,
  renderPreorderStaff,
} from '../../emails/templates';
import { getDisplayFlags, releaseLabel } from '../display';
import { normalisePhone } from '../preorder/phone';

export type PreorderPieceLookup = {
  title: string;
  handle: string;
  colour: string;
  reference: string;
  dropId?: string;
  dropCode: string;
  opensAt: string | null;
  upcoming: boolean;
  href: string;
  allowedSizes: string[];
};

export type FormHandlerDeps = {
  rateLimit: typeof rateLimit;
  verifyTurnstile: typeof verifyTurnstile;
  createSubmission: typeof createSubmission;
  upsertPreorder: typeof upsertPreorder;
  sendEmail: typeof sendEmail;
  isMock: () => boolean;
  careTo: () => string | undefined;
  preorderNotifyStaff: () => boolean;
  siteUrl: () => string;
  lookupDrop: (dropId: string) => Promise<{ code: string; name: string } | null>;
  lookupPiece: (
    pieceId: string,
  ) => Promise<{ title: string; handle: string; opensAt: string | null } | null>;
  /** Fallback when the form omitted pieceId (cached markup). */
  resolvePieceId: (handle: string) => Promise<string | null>;
  lookupPreorderPiece: (pieceId: string) => Promise<PreorderPieceLookup | null>;
};

const defaultDeps: FormHandlerDeps = {
  rateLimit,
  verifyTurnstile,
  createSubmission,
  upsertPreorder,
  sendEmail,
  isMock: isCommerceMock,
  careTo: () => serverEnv('CLIENT_CARE_TO'),
  preorderNotifyStaff: () => serverEnv('PREORDER_NOTIFY_STAFF') === '1',
  siteUrl: () => (serverEnv('PUBLIC_SITE_URL') || 'http://localhost:4321').replace(/\/$/, ''),
  lookupDrop: async () => null,
  lookupPiece: async () => null,
  resolvePieceId: async () => null,
  lookupPreorderPiece: async () => null,
};

async function requireHuman(
  body: Record<string, string>,
  ip: string,
  deps: FormHandlerDeps,
  action: string,
): Promise<boolean> {
  if (deps.isMock()) return true;
  return deps.verifyTurnstile(turnstileTokenOf(body), ip, fetch, action);
}

export async function handleNotify(
  request: Request,
  overrides: Partial<FormHandlerDeps> = {},
): Promise<Response> {
  const deps = { ...defaultDeps, ...overrides };
  const ip = clientIp(request);
  const limited = await deps.rateLimit(ip, 'notify', { limit: 10, windowMs: 60_000 });
  if (!limited.ok) return formError(request, 'rate_limited', 429, '/');

  const body = await parseForm(request);
  if (isHoneypot(body)) return formSuccess(request, '/', { form: 'notify' });

  const parsed = parseBody(notifySchema, body);
  if (!parsed.ok) return formError(request, parsed.error, 400, '/');

  if (!(await requireHuman(body, ip, deps, 'notify'))) {
    return formError(request, 'turnstile', 400, '/');
  }

  const data = parsed.data;
  const dropId = data.dropId?.trim() || undefined;
  let pieceId = data.pieceId?.trim() || undefined;
  if (!dropId && !pieceId) {
    const handle = data.pieceHandle?.trim();
    if (handle) pieceId = (await deps.resolvePieceId(handle)) || undefined;
  }
  if (!dropId && !pieceId) {
    return formError(request, 'missing_target', 400, '/');
  }

  await deps.createSubmission({
    form: 'notify',
    email: data.email,
    dropId,
    pieceId,
    letterOptIn: truthyFlag(data.letterOptIn),
  });

  const logMailFail = (err: unknown) => {
    console.error('[notify] email failed', err instanceof Error ? err.message : err);
  };

  if (dropId) {
    const drop = await deps.lookupDrop(dropId);
    if (drop) {
      const mail = renderNotifyConfirm(drop.code, drop.name);
      await deps.sendEmail({ to: data.email, ...mail }).catch(logMailFail);
    }
  } else if (pieceId) {
    const piece = await deps.lookupPiece(pieceId);
    if (piece?.title) {
      const flags = await getDisplayFlags();
      const dayAtTime =
        flags.showDropDates && piece.opensAt
          ? releaseLabel(piece.opensAt, flags, Date.now(), 'opensDayAtTime')
          : undefined;
      const mail = renderPieceNotifyConfirm(piece.title, dayAtTime);
      await deps.sendEmail({ to: data.email, ...mail }).catch(logMailFail);
    }
  }

  const pieceHandle = (data.pieceHandle || '').trim();
  const redirect = pieceHandle ? `/pieces/${pieceHandle}` : '/';
  return formSuccess(request, redirect, { form: 'notify' });
}

export async function handleContact(
  request: Request,
  overrides: Partial<FormHandlerDeps> = {},
): Promise<Response> {
  const deps = { ...defaultDeps, ...overrides };
  const ip = clientIp(request);
  const redirect = '/client-care/contact';
  const limited = await deps.rateLimit(ip, 'contact', { limit: 8, windowMs: 60_000 });
  if (!limited.ok) return formError(request, 'rate_limited', 429, redirect);

  const body = await parseForm(request);
  if (isHoneypot(body)) return formSuccess(request, redirect, { form: 'contact' });

  const parsed = parseBody(contactSchema, body);
  if (!parsed.ok) return formError(request, parsed.error, 400, redirect);

  if (!(await requireHuman(body, ip, deps, 'contact'))) {
    return formError(request, 'turnstile', 400, redirect);
  }

  const data = parsed.data;
  await deps.createSubmission({
    form: 'contact',
    email: data.email,
    name: data.name,
    topic: data.topic,
    message: data.message,
    orderNumber: data.orderNumber || undefined,
    reference: data.reference || undefined,
  });

  const care = renderContactCare({
    name: data.name,
    email: data.email,
    topic: data.topic,
    message: data.message,
    orderNumber: data.orderNumber,
    reference: data.reference,
  });
  const careTo = deps.careTo();
  if (careTo) {
    await deps.sendEmail({ to: careTo, ...care }).catch(() => null);
  }

  const confirm = renderContactConfirm();
  await deps.sendEmail({ to: data.email, ...confirm }).catch(() => null);

  return formSuccess(request, redirect, { form: 'contact' });
}

export async function handleSubscribe(
  request: Request,
  overrides: Partial<FormHandlerDeps> = {},
): Promise<Response> {
  const deps = { ...defaultDeps, ...overrides };
  const ip = clientIp(request);
  const limited = await deps.rateLimit(ip, 'subscribe', { limit: 10, windowMs: 60_000 });
  if (!limited.ok) return formError(request, 'rate_limited', 429, '/');

  const body = await parseForm(request);
  if (isHoneypot(body)) return formSuccess(request, '/', { form: 'newsletter' });

  const parsed = parseBody(subscribeSchema, body);
  if (!parsed.ok) return formError(request, parsed.error, 400, '/');

  if (!(await requireHuman(body, ip, deps, 'subscribe'))) {
    return formError(request, 'turnstile', 400, '/');
  }

  await deps.createSubmission({ form: 'newsletter', email: parsed.data.email });

  const mail = renderNewsletterConfirm();
  await deps.sendEmail({ to: parsed.data.email, ...mail }).catch(() => null);

  return formSuccess(request, '/', { form: 'newsletter' });
}

function maskEmail(email: string): string {
  const [u, d] = email.split('@');
  if (!d) return '***';
  return `${(u || '').slice(0, 1)}***@${d}`;
}

function maskPhone(phone: string): string {
  const d = phone.replace(/\D/g, '');
  if (d.length < 4) return '***';
  return `***${d.slice(-4)}`;
}

export async function handlePreorder(
  request: Request,
  overrides: Partial<FormHandlerDeps> = {},
): Promise<Response> {
  const deps = { ...defaultDeps, ...overrides };
  const ip = clientIp(request);
  const body = await parseForm(request);
  const handleHint = (body.handle || '').trim();
  const redirect = handleHint ? `/pieces/${handleHint}/preorder` : '/';

  const limited = await deps.rateLimit(ip, 'preorder', { limit: 5, windowMs: 60_000 });
  if (!limited.ok) return formError(request, 'rate_limited', 429, redirect);

  if (isHoneypot(body)) return formSuccess(request, redirect, { form: 'preorder' });

  const parsed = parseBody(preorderSchema, body);
  if (!parsed.ok) return formError(request, parsed.error, 400, redirect);

  if (!(await requireHuman(body, ip, deps, 'preorder'))) {
    return formError(request, 'turnstile', 400, redirect);
  }

  const data = parsed.data;
  const piece = await deps.lookupPreorderPiece(data.pieceId);
  if (!piece) return formError(request, 'missing_piece', 400, redirect);

  if (!piece.upcoming) {
    if (wantsJson(request)) {
      return Response.json({
        ok: false,
        reason: 'available',
        href: piece.href,
        message: 'Good news: it’s available now.',
      });
    }
    return new Response(null, {
      status: 303,
      headers: { location: piece.href },
    });
  }

  const sizeRaw = (data.size || '').trim();
  let size: string | null = sizeRaw || null;
  if (piece.allowedSizes.length) {
    if (!size || !piece.allowedSizes.includes(size)) {
      return formError(request, 'invalid_size', 400, redirect);
    }
  } else {
    size = null;
  }

  const phone = normalisePhone(data.phone);
  const marketingOptIn = truthyFlag(data.marketingOptIn);

  await deps.upsertPreorder({
    pieceId: data.pieceId,
    pieceTitle: piece.title,
    handle: piece.handle,
    colour: piece.colour,
    reference: piece.reference,
    dropId: piece.dropId,
    dropCode: piece.dropCode,
    size,
    variantGid: data.variantGid || null,
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    phone: phone.display,
    phoneE164: phone.e164,
    marketingOptIn,
  });

  if (marketingOptIn) {
    await deps
      .createSubmission({ form: 'newsletter', email: data.email })
      .catch(() => null);
  }

  const sizeLabel = size || '—';
  const pieceUrl = `${deps.siteUrl()}${piece.href}`;
  const mail = renderPreorderConfirm({
    firstName: data.firstName,
    pieceTitle: piece.title,
    colour: piece.colour,
    size: sizeLabel,
    dropCode: piece.dropCode,
    reference: piece.reference,
    url: pieceUrl,
  });
  await deps.sendEmail({ to: data.email, ...mail }).catch((err) => {
    console.error(
      '[preorder] confirm email failed',
      maskEmail(data.email),
      err instanceof Error ? err.message : err,
    );
  });

  if (deps.preorderNotifyStaff()) {
    const careTo = deps.careTo();
    if (careTo) {
      const staff = renderPreorderStaff({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: phone.display,
        pieceTitle: piece.title,
        colour: piece.colour,
        size: sizeLabel,
        handle: piece.handle,
        dropCode: piece.dropCode,
      });
      await deps.sendEmail({ to: careTo, ...staff }).catch(() => null);
    }
  }

  console.info(
    '[preorder] saved',
    maskEmail(data.email),
    maskPhone(phone.display),
    piece.handle,
    sizeLabel,
  );

  const successPath = `/pieces/${piece.handle}?preorder=ok&size=${encodeURIComponent(sizeLabel)}&colour=${encodeURIComponent(piece.colour)}`;
  if (wantsJson(request)) {
    return Response.json({
      ok: true,
      form: 'preorder',
      title: "You're on the list",
      message: `Size ${sizeLabel}. We'll email you as soon as this piece is available.`,
    });
  }
  return new Response(null, {
    status: 303,
    headers: { location: successPath },
  });
}
