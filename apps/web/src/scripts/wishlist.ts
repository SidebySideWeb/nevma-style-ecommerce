/** Wishlist: Reminder on / Remind me toggle for upcoming cards. */

const MUTE_KEY = 'ns_remind_off';

function readMute(): Set<string> {
  try {
    const raw = localStorage.getItem(MUTE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeMute(set: Set<string>) {
  localStorage.setItem(MUTE_KEY, JSON.stringify([...set]));
}

function paint(btn: HTMLButtonElement, on: boolean) {
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.textContent = on ? 'Reminder on' : 'Remind me';
}

function init() {
  const mute = readMute();
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-remind]')];
  if (!buttons.length) return;

  for (const btn of buttons) {
    const handle = btn.dataset.handle || '';
    if (handle && mute.has(handle)) paint(btn, false);

    btn.addEventListener('click', async () => {
      const on = btn.getAttribute('aria-pressed') === 'true';
      const next = !on;
      paint(btn, next);

      if (handle) {
        if (next) mute.delete(handle);
        else mute.add(handle);
        writeMute(mute);
      }

      const fd = new FormData();
      fd.set('action', next ? 'remind' : 'unremind');
      fd.set('handle', handle);
      if (btn.dataset.pieceId) fd.set('pieceId', btn.dataset.pieceId);
      if (btn.dataset.dropId) fd.set('dropId', btn.dataset.dropId);

      try {
        const res = await fetch('/api/wishlist', {
          method: 'POST',
          headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          body: fd,
        });
        const data = (await res.json()) as { ok?: boolean; needSignIn?: boolean };
        // Guests: local mute is enough. Signed-in without session email → piece page.
        if (data.needSignIn && next) {
          location.assign(handle ? `/pieces/${handle}` : '/account/sign-in');
        }
      } catch {
        paint(btn, on);
        if (handle) {
          if (on) mute.delete(handle);
          else mute.add(handle);
          writeMute(mute);
        }
      }
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
