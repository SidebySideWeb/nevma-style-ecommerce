import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStore, rateLimit } from './ratelimit';
import { handleContact, handleNotify, handlePreorder, handleSubscribe } from './form-handlers';

function jsonRequest(path: string, body: Record<string, unknown>): Request {
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'x-forwarded-for': '203.0.113.9',
    },
    body: JSON.stringify(body),
  });
}

describe('form API handlers', () => {
  const store = createMemoryStore();
  const createSubmission = vi.fn(async () => ({ id: 'submission.x', created: true }));
  const sendEmail = vi.fn(async () => ({ id: 'mail_1', skipped: false }));
  const verifyTurnstile = vi.fn(async () => true);
  const lookupDrop = vi.fn(async () => ({ code: 'STYLE 002', name: 'Winter' }));
  const lookupPiece = vi.fn(async () => ({
    title: 'Definition Tee · Bone',
    handle: 'definition-tee-bone',
    opensAt: '2026-11-15T18:00:00Z',
  }));

  const deps = {
    rateLimit: (ip: string, route: string, opts?: { limit?: number; windowMs?: number }) =>
      rateLimit(ip, route, { ...opts, store }),
    verifyTurnstile,
    createSubmission,
    sendEmail,
    isMock: () => false,
    careTo: () => 'care@nevma.test',
    lookupDrop,
    lookupPiece,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    verifyTurnstile.mockResolvedValue(true);
    createSubmission.mockResolvedValue({ id: 'submission.x', created: true });
  });

  it('notify: good request stores submission and emails confirm', async () => {
    const res = await handleNotify(
      jsonRequest('/api/notify', {
        email: 'Alex@Example.com',
        dropId: 'drop.style-002',
        turnstileToken: 'tok',
      }),
      deps,
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, form: 'notify' });
    expect(createSubmission).toHaveBeenCalledWith(
      expect.objectContaining({ form: 'notify', email: 'alex@example.com', dropId: 'drop.style-002' }),
    );
    expect(sendEmail).toHaveBeenCalledOnce();
  });

  it('notify: pieceId alone emails piece confirm', async () => {
    const res = await handleNotify(
      jsonRequest('/api/notify', {
        email: 'Alex@Example.com',
        pieceId: 'piece-definition-tee-bone',
        pieceHandle: 'definition-tee-bone',
        turnstileToken: 'tok',
      }),
      deps,
    );
    expect(res.status).toBe(200);
    expect(createSubmission).toHaveBeenCalledWith(
      expect.objectContaining({
        form: 'notify',
        pieceId: 'piece-definition-tee-bone',
        dropId: undefined,
      }),
    );
    expect(lookupPiece).toHaveBeenCalledWith('piece-definition-tee-bone');
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'alex@example.com',
        subject: expect.stringContaining('Definition Tee · Bone'),
      }),
    );
  });

  it('notify: resolves pieceId from pieceHandle when hidden id was missing', async () => {
    const resolvePieceId = vi.fn(async () => 'piece-definition-tee-white');
    const res = await handleNotify(
      jsonRequest('/api/notify', {
        email: 'Alex@Example.com',
        pieceHandle: 'definition-tee-white',
        turnstileToken: 'tok',
      }),
      { ...deps, resolvePieceId },
    );
    expect(res.status).toBe(200);
    expect(resolvePieceId).toHaveBeenCalledWith('definition-tee-white');
    expect(createSubmission).toHaveBeenCalledWith(
      expect.objectContaining({ pieceId: 'piece-definition-tee-white' }),
    );
  });

  it('notify: rejects when neither drop nor piece can be resolved', async () => {
    const res = await handleNotify(
      jsonRequest('/api/notify', {
        email: 'Alex@Example.com',
        turnstileToken: 'tok',
      }),
      deps,
    );
    expect(res.status).toBe(400);
    expect(createSubmission).not.toHaveBeenCalled();
  });

  it('notify: invalid email', async () => {
    const res = await handleNotify(jsonRequest('/api/notify', { email: 'not-an-email' }), deps);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false, error: 'invalid_email' });
    expect(createSubmission).not.toHaveBeenCalled();
  });

  it('notify: bad Turnstile', async () => {
    verifyTurnstile.mockResolvedValueOnce(false);
    const res = await handleNotify(
      jsonRequest('/api/notify', { email: 'a@b.co', turnstileToken: 'bad' }),
      deps,
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false, error: 'turnstile' });
    expect(createSubmission).not.toHaveBeenCalled();
  });

  it('notify: honeypot pretends success and stores nothing', async () => {
    const res = await handleNotify(
      jsonRequest('/api/notify', { email: 'a@b.co', company: 'Spam Co' }),
      deps,
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, form: 'notify' });
    expect(createSubmission).not.toHaveBeenCalled();
  });

  it('notify: rate limit', async () => {
    const limStore = createMemoryStore();
    const tight = {
      ...deps,
      rateLimit: (ip: string, route: string) =>
        rateLimit(ip, route, { limit: 1, windowMs: 60_000, store: limStore }),
    };
    await handleNotify(jsonRequest('/api/notify', { email: 'a@b.co', turnstileToken: 't' }), tight);
    const res = await handleNotify(
      jsonRequest('/api/notify', { email: 'b@b.co', turnstileToken: 't' }),
      tight,
    );
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ ok: false, error: 'rate_limited' });
  });

  it('contact: good request notifies care and confirms shopper', async () => {
    const res = await handleContact(
      jsonRequest('/api/contact', {
        email: 'alex@nevma.test',
        name: 'Alex',
        topic: 'A piece',
        message: 'Hello',
        turnstileToken: 'tok',
      }),
      deps,
    );
    expect(res.status).toBe(200);
    expect(createSubmission).toHaveBeenCalledWith(
      expect.objectContaining({ form: 'contact', name: 'Alex', topic: 'A piece' }),
    );
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it('contact: honeypot', async () => {
    const res = await handleContact(
      jsonRequest('/api/contact', {
        email: 'a@b.co',
        name: 'A',
        topic: 'T',
        message: 'M',
        website: 'http://spam',
      }),
      deps,
    );
    expect(res.status).toBe(200);
    expect(createSubmission).not.toHaveBeenCalled();
  });

  it('subscribe: invalid email and good path', async () => {
    const bad = await handleSubscribe(jsonRequest('/api/subscribe', { email: '' }), deps);
    expect(bad.status).toBe(400);

    const good = await handleSubscribe(
      jsonRequest('/api/subscribe', { email: 'letter@nevma.test', turnstileToken: 't' }),
      deps,
    );
    expect(good.status).toBe(200);
    expect(createSubmission).toHaveBeenCalledWith({
      form: 'newsletter',
      email: 'letter@nevma.test',
    });
    expect(sendEmail).toHaveBeenCalledOnce();
  });

  it('no-JS success redirects with ?sent=1', async () => {
    const req = new Request('http://localhost/api/subscribe', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ email: 'a@b.co', turnstileToken: 't' }),
    });
    const res = await handleSubscribe(req, deps);
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/?sent=1');
  });

  it('preorder: upserts and emails confirm', async () => {
    const upsertPreorder = vi.fn(async () => ({ id: 'preorder.x', created: true }));
    const lookupPreorderPiece = vi.fn(async () => ({
      title: 'Cap · Sand',
      handle: 'suede-cap-sand',
      colour: 'Sand',
      reference: 'NS-002',
      dropCode: 'STYLE 002',
      dropId: 'drop.1',
      opensAt: '2027-01-01T00:00:00Z',
      upcoming: true,
      href: '/pieces/suede-cap-sand',
      allowedSizes: ['S', 'M', 'L'],
    }));
    const res = await handlePreorder(
      jsonRequest('/api/preorder', {
        email: 'Alex@Example.com',
        firstName: 'Alex',
        lastName: 'Reed',
        phone: '6912345678',
        size: 'M',
        pieceId: 'piece.cap',
        handle: 'suede-cap-sand',
        turnstileToken: 'tok',
      }),
      { ...deps, upsertPreorder, lookupPreorderPiece },
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(upsertPreorder).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'alex@example.com', size: 'M', firstName: 'Alex' }),
    );
    expect(sendEmail).toHaveBeenCalled();
  });

  it('preorder: refuses invalid size and available pieces', async () => {
    const upsertPreorder = vi.fn(async () => ({ id: 'preorder.x', created: true }));
    const lookupPreorderPiece = vi.fn(async () => ({
      title: 'Cap · Sand',
      handle: 'suede-cap-sand',
      colour: 'Sand',
      reference: 'NS-002',
      dropCode: 'STYLE 002',
      opensAt: null,
      upcoming: true,
      href: '/pieces/suede-cap-sand',
      allowedSizes: ['S', 'M'],
    }));
    const badSize = await handlePreorder(
      jsonRequest('/api/preorder', {
        email: 'a@b.co',
        firstName: 'A',
        lastName: 'B',
        phone: '6912345678',
        size: 'XL',
        pieceId: 'piece.cap',
        handle: 'suede-cap-sand',
        turnstileToken: 't',
      }),
      { ...deps, upsertPreorder, lookupPreorderPiece },
    );
    expect(badSize.status).toBe(400);
    expect(upsertPreorder).not.toHaveBeenCalled();

    lookupPreorderPiece.mockResolvedValueOnce({
      title: 'Cap · Sand',
      handle: 'suede-cap-sand',
      colour: 'Sand',
      reference: 'NS-002',
      dropCode: 'STYLE 002',
      opensAt: null,
      upcoming: false,
      href: '/pieces/suede-cap-sand',
      allowedSizes: ['M'],
    });
    const avail = await handlePreorder(
      jsonRequest('/api/preorder', {
        email: 'a@b.co',
        firstName: 'A',
        lastName: 'B',
        phone: '6912345678',
        size: 'M',
        pieceId: 'piece.cap',
        handle: 'suede-cap-sand',
        turnstileToken: 't',
      }),
      { ...deps, upsertPreorder, lookupPreorderPiece },
    );
    const body = await avail.json();
    expect(body).toMatchObject({ ok: false, reason: 'available' });
  });
});
