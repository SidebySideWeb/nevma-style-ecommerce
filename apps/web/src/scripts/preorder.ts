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

export function initPreorder() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-preorder-dialog]');
  if (!dialog || dialog.dataset.preorderReady === '1') return;
  dialog.dataset.preorderReady = '1';

  let lastFocus: HTMLElement | null = null;

  function open() {
    lastFocus =
      (document.activeElement as HTMLElement) ||
      document.querySelector<HTMLElement>('[data-preorder-open]');
    if (!dialog!.open) {
      try {
        dialog!.showModal();
      } catch {
        // Fallback: no-JS page
        const href = document.querySelector<HTMLAnchorElement>('[data-preorder-open]')?.href;
        if (href) location.assign(href);
        return;
      }
    }
    document.documentElement.style.overflow = 'hidden';
    const success = dialog!.querySelector<HTMLElement>('[data-preorder-success]');
    const focusTarget =
      success ||
      dialog!.querySelector<HTMLElement>('input:not([type="hidden"]):not(.s-vh)') ||
      dialog!.querySelector<HTMLElement>('button.s-chip') ||
      dialog!.querySelector<HTMLElement>('[data-preorder-close]');
    focusTarget?.focus();
  }

  function close() {
    if (dialog!.open) dialog!.close();
    document.documentElement.style.overflow = '';
    lastFocus?.focus();
  }

  document.addEventListener('click', (e) => {
    const trigger = (e.target as Element | null)?.closest?.('[data-preorder-open]');
    if (!trigger || !document.body.contains(dialog)) return;
    e.preventDefault();
    open();
  });

  for (const btn of dialog.querySelectorAll('[data-preorder-close]')) {
    btn.addEventListener('click', () => close());
  }

  dialog.addEventListener('click', (e) => {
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
    const fd = new FormData(form);
    const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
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
        message?: string;
      };
      if (data.reason === 'available' && data.href) {
        const panel = dialog.querySelector('[data-preorder-panel]');
        if (panel) {
          panel.innerHTML = `<p role="status" tabindex="-1" data-preorder-success style="margin:0 0 16px;font-size:16px">Good news: it's available now.</p><a class="s-btn s-btn-p" href="${data.href}" style="width:100%;text-align:center;text-decoration:none">See the piece</a>`;
          panel.querySelector<HTMLElement>('[data-preorder-success]')?.focus();
        }
        return;
      }
      if (!data.ok) {
        const err = data.error || 'form';
        const msg = ERR[err] || 'Something went wrong. Try again.';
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
        panel.innerHTML = `<div data-preorder-success tabindex="-1" role="status"><p class="s-eb" style="margin:0 0 12px">Preorder</p><p style="margin:0 0 24px;font-size:16px;line-height:1.5;overflow-wrap:anywhere">${data.message}</p><button type="button" class="s-btn s-btn-p" data-preorder-close style="width:100%">Close</button></div>`;
        panel.querySelector<HTMLElement>('[data-preorder-success]')?.focus();
        panel.querySelector('[data-preorder-close]')?.addEventListener('click', () => close());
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
