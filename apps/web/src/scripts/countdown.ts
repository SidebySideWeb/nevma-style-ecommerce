/** Countdown timers: tick every 30s; when open time passes, reload once for fresh buy UI. */

const TICK_MS = 30_000;
const RELOAD_KEY = 'nv-cd-reload';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function parts(targetMs: number, nowMs: number) {
  const diff = Math.max(0, targetMs - nowMs);
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor(diff / 3_600_000) % 24;
  const minutes = Math.floor(diff / 60_000) % 60;
  return { days, hours, minutes, remaining: diff };
}

function aria(name: string, p: { days: number; hours: number; minutes: number }): string {
  return `${name} opens in ${p.days} days, ${p.hours} hours and ${p.minutes} minutes`;
}

async function reloadOnce(targetMs: number) {
  const key = `${RELOAD_KEY}:${location.pathname}:${targetMs}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch {
    /* private mode — still reload */
  }
  // Drop the ISR copy first so a normal reload shows the buy UI (no hard refresh).
  try {
    await fetch('/api/open-refresh', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: location.pathname }),
      keepalive: true,
    });
  } catch {
    /* still reload — cron may have purged */
  }
  location.reload();
}

function paint(root: HTMLElement) {
  const target = Number(root.dataset.opensAt);
  const name = root.dataset.dropCode || '';
  if (!Number.isFinite(target)) return;
  const p = parts(target, Date.now());
  root.setAttribute('aria-label', aria(name, p));
  const nums = root.querySelectorAll<HTMLElement>('[data-cd]');
  const map: Record<string, string> = {
    days: String(p.days),
    hours: pad2(p.hours),
    minutes: pad2(p.minutes),
  };
  for (const el of nums) {
    const key = el.dataset.cd;
    if (key && key in map) el.textContent = map[key]!;
  }
  if (p.remaining <= 0) void reloadOnce(target);
}

function init() {
  const nodes = [...document.querySelectorAll<HTMLElement>('.s-cd[data-opens-at]')];
  if (!nodes.length) return;

  const targets = nodes
    .map((n) => Number(n.dataset.opensAt))
    .filter((t) => Number.isFinite(t));

  const tick = () => {
    for (const n of nodes) paint(n);
  };
  tick();
  window.setInterval(tick, TICK_MS);

  // Wake near the open instant so we don't wait up to 30s on the interval.
  const now = Date.now();
  for (const t of targets) {
    const wait = t - now;
    if (wait > 0 && wait < 24 * 60 * 60 * 1000) {
      window.setTimeout(tick, wait + 250);
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

export {};
