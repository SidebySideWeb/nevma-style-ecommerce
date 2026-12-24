/** Preorder modal: dialog a11y, size chips, fetch submit. */

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const ERR: Record<string, string> = {
  first_name_required: 'Enter your first name.',
  last_name_required: 'Enter your last name.',
  invalid_email: 'Enter a valid email.',
  phone_required: 'Enter your phone number.',
  invalid_size: 'Choose a size.',
  missing_piece: 'This piece is no longer available to preorder.',
  turnstile: 'Please confirm you are human.',
  rate_limited: 'Too many tries. Wait a minute and try again.',
};

type TurnstileApi = {
  render: (el: HTMLElement, opts: { sitekey: string; size?: string; action?: string }) => string;
  reset: (widgetId?: string) => void;
  getResponse: (widgetId?: string) => string;
};

function turnstileApi(): TurnstileApi | undefined {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile;
}

function showErr(form: HTMLFormElement, key: string, message: string) {
  const el = form.querySelector<HTMLElement>(`[data-preorder-error="${key}"]`);
  if (!el) return;
  el.hidden = false;
  el.textContent = message;
  el.scrollIntoView({ block: 'nearest' });
}

function clearErrs(form: HTMLFormElement) {
  for (const el of form.querySelectorAll<HTMLElement>('[data-preorder-error]')) {
    el.hidden = true;
    el.textContent = '';
  }
}

function trapFocus(dialog: HTMLElement, e: KeyboardEvent) {
  if (e.key !== 'Tab') return;
  const nodes = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (n) => !n.hasAttribute('disabled') && n.offsetParent !== null,
  );
  if (!nodes.length) return;
  const first = nodes[0]!;
  const last = nodes[nodes.length - 1]!;
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

function fallbackHref(): string | null {
  const a = document.querySelector<HTMLAnchorElement>('[data-preorder-open]');
  return a?.getAttribute('href') || a?.href || null;
}

function makeCloseX(onClose: () => void): HTMLButtonElement {
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 's-preorder__x';
  x.dataset.preorderClose = '';
  x.setAttribute('aria-label', 'Close');
  x.textContent = '×';
  x.addEventListener('click', onClose);
  return x;
}

/** Compact confirmation UI (replaces the form; keeps the ×). */
function mountSuccess(
  panel: Element,
  dialog: HTMLDialogElement,
  opts: {
    eyebrow: string;
    title: string;
    copy: string;
    ctaLabel: string;
    href?: string;
    onClose: () => void;
  },
): HTMLElement {
  dialog.classList.add('s-preorder--done');
  panel.replaceChildren();
  panel.append(makeCloseX(opts.onClose));

  const wrap = document.createElement('div');
  wrap.className = 's-preorder__success';
  wrap.dataset.preorderSuccess = '';
  wrap.tabIndex = -1;
  wrap.setAttribute('role', 'status');

  const eye = document.createElement('p');
  eye.className = 's-eb s-preorder__success-eye';
  eye.textContent = opts.eyebrow;

  const title = document.createElement('p');
  title.id = 'preorder-success-title';
  title.className = 's-disp s-preorder__success-title';
  title.textContent = opts.title;

  const rule = document.createElement('span');
  rule.className = 's-rule s-preorder__success-rule';
  rule.setAttribute('aria-hidden', 'true');

  const copy = document.createElement('p');
  copy.className = 's-preorder__success-copy';
  copy.textContent = opts.copy;

  let cta: HTMLElement;
  if (opts.href) {
    const a = document.createElement('a');
    a.className = 's-btn s-btn-p s-preorder__success-cta';
    a.href = opts.href;
    a.textContent = opts.ctaLabel;
    cta = a;
  } else {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 's-btn s-btn-p s-preorder__success-cta';
    btn.dataset.preorderClose = '';
    btn.textContent = opts.ctaLabel;
    btn.addEventListener('click', opts.onClose);
    cta = btn;
  }

  wrap.append(eye, title, rule, copy, cta);
  panel.append(wrap);
  return wrap;
}

export function initPreorder() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-preorder-dialog]');
  if (!dialog || dialog.dataset.preorderReady === '1') return;
  dialog.dataset.preorderReady = '1';

  // Escape absolute buy-box / overflow ancestors (Safari dialog bugs).
  if (dialog.parentElement !== document.body) {
    document.body.appendChild(dialog);
  }

  let lastFocus: HTMLElement | null = null;
  let ignoreBackdrop = false;
  let turnstileWidgetId: string | undefined;

  /** Turnstile cannot init inside a closed dialog — mount/reset once visible.
   * Do not call turnstile.ready(): it throws when api.js is loaded with async/defer (Base.astro). */
  function mountTurnstile() {
    const el = dialog!.querySelector<HTMLElement>('[data-preorder-turnstile]');
    const sitekey = el?.dataset.sitekey;
    if (!el || !sitekey) return;

    const run = (): boolean => {
      const ts = turnstileApi();
      if (!ts) return false;
      try {
        if (turnstileWidgetId) {
          ts.reset(turnstileWidgetId);
          return true;
        }
        el.replaceChildren();
        turnstileWidgetId = ts.render(el, { sitekey, size: 'flexible', action: 'preorder' });
        return Boolean(turnstileWidgetId);
      } catch {
        return false;
      }
    };

    if (run()) return;
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      if (run() || n > 50) window.clearInterval(id);
    }, 100);
  }

  async function waitForTurnstileToken(ms = 4000): Promise<string> {
    const ts = turnstileApi();
    const start = Date.now();
    while (Date.now() - start < ms) {
      const fromWidget =
        (turnstileWidgetId && ts?.getResponse(turnstileWidgetId)) || '';
      const fromInput =
        dialog!.querySelector<HTMLInputElement>('[name="cf-turnstile-response"]')?.value || '';
      const token = fromWidget || fromInput;
      if (token) return token;
      await new Promise((r) => setTimeout(r, 100));
    }
    return '';
  }

  function open() {
    lastFocus =
      (document.activeElement as HTMLElement) ||
      document.querySelector<HTMLElement>('[data-preorder-open]');

    ignoreBackdrop = true;
    try {
      if (!dialog!.open) dialog!.showModal();
    } catch {
      const href = fallbackHref();
      if (href) location.assign(href);
      return;
    }

    if (!dialog!.open) {
      const href = fallbackHref();
      if (href) location.assign(href);
      return;
    }

    document.documentElement.style.overflow = 'hidden';
    // Clear honeypot in case a password manager filled it while the dialog was closed.
    for (const honey of dialog!.querySelectorAll<HTMLInputElement>('input.s-vh[name="website"], input.s-vh[name="company"]')) {
      honey.value = '';
    }
    mountTurnstile();
    const success = dialog!.querySelector<HTMLElement>('[data-preorder-success]');
    const focusTarget =
      success ||
      dialog!.querySelector<HTMLElement>('input:not([type="hidden"]):not(.s-vh)') ||
      dialog!.querySelector<HTMLElement>('button.s-chip') ||
      dialog!.querySelector<HTMLElement>('[data-preorder-close]');
    focusTarget?.focus();
    requestAnimationFrame(() => {
      ignoreBackdrop = false;
    });
  }

  function close() {
    if (dialog!.open) dialog!.close();
    document.documentElement.style.overflow = '';
    lastFocus?.focus();
  }

  for (const trigger of document.querySelectorAll<HTMLElement>('[data-preorder-open]')) {
    trigger.addEventListener(
      'click',
      (e) => {
        // Always take over when the dialog exists; fall back to navigation if open fails.
        e.preventDefault();
        e.stopPropagation();
        open();
      },
      true,
    );
  }

  for (const btn of dialog.querySelectorAll('[data-preorder-close]')) {
    btn.addEventListener('click', () => close());
  }

  dialog.addEventListener('click', (e) => {
    if (ignoreBackdrop) return;
    if (e.target === dialog) close();
  });

  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });

  dialog.addEventListener('keydown', (e) => trapFocus(dialog, e));

  if (dialog.hasAttribute('open') || dialog.open) open();

  const form = dialog.querySelector<HTMLFormElement>('[data-preorder-form]');
  if (!form) return;

  const sizeInput = form.querySelector<HTMLInputElement>('[data-preorder-size]');
  const variantInput = form.querySelector<HTMLInputElement>('[data-preorder-variant]');
  const chips = [...form.querySelectorAll<HTMLButtonElement>('[data-preorder-sizes] .s-chip')];

  function selectSize(chip: HTMLButtonElement) {
    for (const c of chips) c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
    if (sizeInput) sizeInput.value = chip.dataset.size || '';
    if (variantInput) variantInput.value = chip.dataset.variant || '';
  }

  for (const chip of chips) {
    chip.addEventListener('click', () => selectSize(chip));
  }

  const urlSize = new URLSearchParams(location.search).get('size');
  if (urlSize) {
    const match = chips.find((c) => c.dataset.size === urlSize);
    if (match) selectSize(match);
  } else if (chips.length === 1) {
    selectSize(chips[0]!);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrs(form);
    if (sizeInput && chips.length && !sizeInput.value) {
      showErr(form, 'size', ERR.invalid_size);
      return;
    }
    const needsTurnstile = Boolean(dialog.querySelector('[data-preorder-turnstile]'));
    const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    let token = '';
    if (needsTurnstile) {
      mountTurnstile();
      token = await waitForTurnstileToken();
      if (!token) {
        showErr(form, 'form', ERR.turnstile);
        if (submitBtn) submitBtn.disabled = false;
        return;
      }
    }
    const fd = new FormData(form);
    if (token) fd.set('cf-turnstile-response', token);
    try {
      const res = await fetch('/api/preorder', {
        method: 'POST',
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: fd,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        reason?: string;
        href?: string;
        title?: string;
        message?: string;
      };
      if (data.reason === 'available' && data.href) {
        const panel = dialog.querySelector('[data-preorder-panel]');
        if (panel) {
          mountSuccess(panel, dialog, {
            eyebrow: 'Preorder',
            title: 'Available now',
            copy: 'This piece is live — you can buy it.',
            ctaLabel: 'See the piece',
            href: data.href,
            onClose: close,
          }).focus();
        }
        return;
      }
      if (!data.ok) {
        const err = data.error || 'form';
        const msg = ERR[err] || 'Something went wrong. Try again.';
        if (err === 'turnstile') {
          showErr(form, 'form', msg);
          mountTurnstile();
          return;
        }
        if (err.includes('name') || err.includes('email') || err.includes('phone') || err.includes('size')) {
          const key =
            err === 'first_name_required'
              ? 'firstName'
              : err === 'last_name_required'
                ? 'lastName'
                : err === 'invalid_email'
                  ? 'email'
                  : err === 'phone_required'
                    ? 'phone'
                    : err === 'invalid_size'
                      ? 'size'
                      : 'form';
          showErr(form, key, msg);
        } else {
          showErr(form, 'form', msg);
        }
        return;
      }
      const panel = dialog.querySelector('[data-preorder-panel]');
      if (panel && data.message) {
        mountSuccess(panel, dialog, {
          eyebrow: 'Preorder',
          title: data.title || "You're on the list",
          copy: data.message,
          ctaLabel: 'Close',
          onClose: close,
        }).focus();
      }
    } catch {
      showErr(form, 'form', 'Something went wrong. Try again.');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPreorder);
} else {
  initPreorder();
}
