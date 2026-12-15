/**
 * ecomcanvas core: cart adapter, motion helpers, live region, number roll.
 * Shared by every component. No dependencies.
 */

const ec = (window.ecomcanvas ||= {});

/* ------------------------------------------------------------------ events */

/** 1 where text runs left to right around `el`, -1 where it runs right to left. */
export function dir(el = document.documentElement) {
  return getComputedStyle(el).direction === 'rtl' ? -1 : 1;
}

/**
 * The storage key for state kept in the browser (the wishlist) around `el`.
 * Inside [data-ec-store="name"] it's a list of its own, so previews sharing
 * a page don't share it; everywhere else it's the store-wide `base`.
 */
export function storeKey(el, base) {
  const name = storeName(el);
  return name ? `${base}:${name}` : base;
}

/** The [data-ec-store] `el` sits in, or '' for the store itself. */
export function storeName(el) {
  return el?.closest?.('[data-ec-store]')?.getAttribute('data-ec-store') || '';
}

/**
 * Whether a cart or wishlist event belongs to `el`'s store. Listeners on
 * document use it so a preview's cart changes stay in that preview.
 */
export function sameStore(el, event) {
  const from = event.detail?.store ?? (event.target instanceof Element ? storeName(event.target) : '');
  return from === storeName(el);
}

export function emit(target, name, detail = {}) {
  // Cancelable, so a listener can stop what's about to happen (ec:add:start).
  const event = new CustomEvent(name, { bubbles: true, composed: true, cancelable: true, detail });
  target.dispatchEvent(event);
  return event;
}

export function define(name, ctor) {
  if (!customElements.get(name)) customElements.define(name, ctor);
}

/* ------------------------------------------------------------------ motion */

const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');

export const motion = {
  reduced(el = document.documentElement) {
    return reducedQuery.matches || !!el.closest?.('[data-ec-reduced-motion]');
  },

  /** Resolved duration in ms of a token such as 'dur-enter', read from CSS so the
   *  time scale and reduced motion apply to JS animations too. */
  duration(el, token) {
    if (typeof token === 'number') return token * timeScale(el);
    const raw = getComputedStyle(el).getPropertyValue(`--ec-${token}`).trim();
    return parseTime(raw);
  },

  easing(el, token) {
    return getComputedStyle(el).getPropertyValue(`--ec-ease-${token}`).trim() || 'ease-out';
  },

  /** Web Animations wrapper that speaks in tokens. Always returns an Animation
   *  so callers can await `.finished`, even under reduced motion. */
  animate(el, keyframes, { duration = 'dur-enter', easing = 'out', delay = 0, fill = 'none', composite } = {}) {
    const reduced = this.reduced(el);
    return el.animate(keyframes, {
      duration: reduced ? 1 : this.duration(el, duration),
      easing: this.easing(el, easing),
      delay: reduced ? 0 : delay * timeScale(el),
      fill,
      composite,
    });
  },
};

/**
 * The library's one way to replace content in place: the outgoing element
 * lifts and fades on ease-in, the incoming one rises in on ease-out a beat
 * later. Picks up from wherever an interrupted swap left either element.
 * Used for button faces, notes and any label that changes.
 */
export function swap(outgoing, incoming, { direction = 1 } = {}) {
  const distance = (el) => getComputedStyle(el).getPropertyValue('--ec-swap-distance').trim() || '0.35em';
  // Resume from where an interrupted swap left an element. Only when one is
  // actually running: otherwise the computed style is the new resting state
  // (callers often flip a state attribute first), not where the eye is.
  const take = (el) => {
    if (!el || !el.getAnimations().some((a) => a.playState === 'running')) return null;
    const cs = getComputedStyle(el);
    const snapshot = {
      opacity: cs.opacity,
      transform: cs.transform === 'none' ? 'translateY(0)' : cs.transform,
      filter: cs.filter === 'none' ? 'blur(0px)' : cs.filter,
    };
    el.getAnimations().forEach((a) => a.cancel());
    return snapshot;
  };
  const outFrom = take(outgoing);
  const inFrom = take(incoming);
  // An earlier swap that was interrupted can leave its "faded out" end state
  // held on the element now coming back in (its clean-up never ran). Clear
  // it, or the element would vanish again the moment it finishes arriving.
  incoming?.getAnimations().forEach((a) => a.cancel());
  const animations = [];

  // The two never share the stage at full strength: the outgoing text is gone
  // in 100ms, the incoming starts at 70ms, and both are softly blurred while
  // they move, so the moment they overlap reads as one change, not two words.
  if (outgoing) {
    const d = distance(outgoing);
    const out = motion.animate(
      outgoing,
      [
        { ...(outFrom || { opacity: 1, transform: 'translateY(0)', filter: 'blur(0px)' }), visibility: 'visible' },
        { opacity: 0, transform: `translateY(calc(${d} * ${-direction}))`, filter: 'blur(2px)', visibility: 'visible' },
      ],
      { duration: 'dur-press', easing: 'in', fill: 'forwards' },
    );
    animations.push(out);
  }
  if (incoming) {
    const d = distance(incoming);
    const start =
      inFrom && Number(inFrom.opacity) > 0.01
        ? inFrom
        : { opacity: 0, transform: `translateY(calc(${d} * ${direction}))`, filter: 'blur(2px)' };
    animations.push(
      motion.animate(incoming, [start, { opacity: 1, transform: 'translateY(0)', filter: 'blur(0px)' }], {
        duration: 'dur-enter',
        easing: 'out',
        delay: outgoing ? 70 : 0,
        fill: 'backwards',
      }),
    );
  }
  // The outgoing element holds its faded end state until the whole swap is
  // over, then hands back to CSS (or is removed by the caller).
  return Promise.all(animations.map((a) => a.finished))
    .then(() => animations[0]?.effect?.target === outgoing && animations[0].cancel())
    .catch(() => {});
}

/* ----------------------------------------------------------------- haptics */

const PULSES = { success: 10, error: [12, 60, 12] };

/**
 * A short vibration for a moment that confirms or refuses something the
 * shopper did. Off unless the theme opts in with data-ec-haptics on <html>,
 * <body> or a section (data-ec-haptics="off" turns it off inside one).
 * Skipped under reduced motion. Android only: Safari has no vibration.
 */
export function haptic(el = document.body, kind = 'success') {
  if (!navigator.vibrate || !el?.closest) return;
  if (el.closest('[data-ec-haptics]')?.dataset.ecHaptics === 'off') return;
  if (!el.closest('[data-ec-haptics]') || motion.reduced(el)) return;
  navigator.vibrate(PULSES[kind] ?? PULSES.success);
}

/** "No": a small sideways shake. Errors and limits use the same one. */
export function nudge(el) {
  haptic(el, 'error');
  if (!el || motion.reduced(el)) return Promise.resolve();
  el.getAnimations().filter((a) => a.id === 'ec-nudge').forEach((a) => a.cancel());
  const animation = motion.animate(
    el,
    [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-3px)', offset: 0.2 },
      { transform: 'translateX(3px)', offset: 0.45 },
      { transform: 'translateX(-1.5px)', offset: 0.7 },
      { transform: 'translateX(0)' },
    ],
    { duration: 320, easing: 'out' },
  );
  animation.id = 'ec-nudge';
  return animation.finished.catch(() => {});
}

/* -------------------------------------------------------------- busy button */

const SPINNER =
  '<svg class="ec-button__spinner" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle class="ec-button__spinner-track" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9" stroke-dasharray="16 100"/></svg>';
const CHECK = '<svg class="ec-button__check" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg>';
const settling = new WeakMap();

/**
 * The small Add buttons' feedback, the same as EC Add to cart's: after
 * 150ms the label gives way to a spinner, which turns into a tick when the
 * add works. The label stays in place underneath, so the width never moves.
 * `added` puts a word beside the tick ("Added"), for wide buttons.
 * Returns done(ok). On success the tick holds for `hold` ms (Infinity keeps
 * it), then the label returns; on failure the label returns at once. With
 * `leaving`, the row is about to go: busy.settled() resolves after the hold
 * and the tick stays on while it leaves.
 */
export function busy(button, { hold = 1400, leaving = false, added = '' } = {}) {
  if (!button.querySelector(':scope > .ec-button__spinner')) {
    button.insertAdjacentHTML('beforeend', `${SPINNER}<span class="ec-button__done" aria-hidden="true">${CHECK}<span></span></span>`);
  }
  button.querySelector(':scope > .ec-button__done > span').textContent = added;
  button.setAttribute('aria-busy', 'true');
  button.dataset.ecBusy = '';
  delete button.dataset.ecSettled;
  let shownAt = 0;
  let finish;
  settling.set(button, new Promise((resolve) => (finish = resolve)));
  const timer = setTimeout(() => {
    shownAt = performance.now();
    button.dataset.ecBusy = 'loading';
  }, 150);

  return async function done(ok) {
    clearTimeout(timer);
    // The spinner, once shown, stays long enough to read as one.
    const left = shownAt ? 450 - (performance.now() - shownAt) : 0;
    if (left > 0) await new Promise((r) => setTimeout(r, left));
    button.removeAttribute('aria-busy');
    if (ok) {
      button.dataset.ecBusy = 'done';
      if (hold === Infinity) return finish();
      await new Promise((r) => setTimeout(r, hold));
      if (leaving) {
        button.dataset.ecSettled = '';
        finish();
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    delete button.dataset.ecBusy;
    delete button.dataset.ecSettled;
    finish();
  };
}

/** Resolves once a busy button has finished showing its tick. */
busy.settled = (button) => (button && settling.get(button)) || Promise.resolve();

/** Opens or closes a .ec-note with the given text. */
export function note(el, text, { tone } = {}) {
  if (!el) return;
  if (text) {
    el.querySelector('.ec-note__text').textContent = text;
    if (tone) el.dataset.tone = tone;
    else delete el.dataset.tone;
    el.dataset.open = '';
  } else {
    delete el.dataset.open;
  }
}

function timeScale(el) {
  return parseFloat(getComputedStyle(el).getPropertyValue('--ec-time-scale')) || 1;
}

function parseTime(raw) {
  if (!raw) return 0;
  const n = parseFloat(raw);
  return raw.endsWith('ms') ? n : raw.endsWith('s') ? n * 1000 : n;
}

/* ------------------------------------------------------------- live region */

let liveRegion;
export function announce(message, { assertive = false } = {}) {
  if (!liveRegion) {
    liveRegion = document.createElement('div');
    liveRegion.className = 'ec-sr-only';
    liveRegion.setAttribute('aria-live', 'polite');
    liveRegion.setAttribute('aria-atomic', 'true');
    liveRegion.dataset.ecLive = '';
    document.body.append(liveRegion);
  }
  // An open modal makes everything outside it inert, so the region has to
  // live inside the top-most modal to be heard.
  const host = [...document.querySelectorAll('dialog[open]')].filter((d) => d.matches(':modal')).pop() || document.body;
  if (liveRegion.parentElement !== host) host.append(liveRegion);
  liveRegion.setAttribute('aria-live', assertive ? 'assertive' : 'polite');
  // Clear first so an identical message is announced again.
  liveRegion.textContent = '';
  setTimeout(() => (liveRegion.textContent = message), 60);
}

/* -------------------------------------------------------------------- roll */

/**
 * Rolls the characters of `el` to `next`. Only characters that changed move;
 * digits roll up when the number grows and down when it shrinks.
 * Text is right-aligned for the diff so "£9.00" → "£10.00" rolls the right digits.
 */
export function roll(el, next, { direction } = {}) {
  next = String(next);
  // Mid-roll the element holds both old and new digits, so use the value it's
  // heading to; at rest, what's on screen is the truth (it may have been set
  // directly since the last roll).
  const prev = el.classList.contains('ec-rolling') ? el.dataset.ecRollValue ?? el.textContent : el.textContent;
  // Already there, or already on its way there: leave any roll in flight alone.
  if (prev === next) return Promise.resolve();
  el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  el.dataset.ecRollValue = next;
  if (motion.reduced(el)) {
    el.textContent = next;
    return Promise.resolve();
  }

  direction ??= toNumber(next) >= toNumber(prev) ? 1 : -1;

  el.textContent = '';
  el.classList.add('ec-rolling');
  const animations = [];
  let changedIndex = 0;

  for (const [from, to] of pairUp(prev, next)) {
    if (from === to) {
      el.append(to);
      continue;
    }
    const slot = document.createElement('span');
    slot.className = 'ec-roll__slot';
    const out = document.createElement('span');
    out.className = 'ec-roll__out';
    out.setAttribute('aria-hidden', 'true');
    // A character with nothing to pair with ("112" → "44.1") rolls against an
    // empty span. An empty span has no baseline, so its slot would sit on its
    // bottom edge and make the line taller for the length of the roll. A
    // zero-width space gives it the text's own baseline, and nothing to see.
    out.textContent = from || '\u200b';
    const inc = document.createElement('span');
    inc.className = 'ec-roll__in';
    inc.textContent = to || '\u200b';
    slot.append(out, inc);
    el.append(slot);

    const delay = changedIndex++ * 22;
    const travel = `${direction * 100}%`;
    const back = `${direction * -100}%`;
    animations.push(
      motion.animate(out, [{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${back})`, opacity: 0 }], {
        duration: 'dur-enter', easing: 'out', delay, fill: 'both',
      }),
      motion.animate(inc, [{ transform: `translateY(${travel})`, opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], {
        duration: 'dur-enter', easing: 'out', delay, fill: 'both',
      }),
    );
  }

  return Promise.all(animations.map((x) => x.finished))
    .then(() => {
      if (el.dataset.ecRollValue === next) {
        el.textContent = next;
        el.classList.remove('ec-rolling');
      }
    })
    .catch(() => {});
}

/**
 * Pairs each character of `next` with what it replaces in `prev`.
 * Digits are matched right-to-left among digits only, so currency symbols,
 * separators and words stay still: "£88.00" → "£104.00" rolls 8→0, 8→4 and
 * brings in a new 1, while "£" and ".00" don't move. Text without digits
 * swaps as one piece.
 */
function pairUp(prev, next) {
  const isDigit = (c) => c >= '0' && c <= '9';
  const prevDigits = [...prev].filter(isDigit);
  const nextDigits = [...next].filter(isDigit);
  if (!nextDigits.length || !prevDigits.length) return [[prev, next]];

  const pairs = [];
  // Leading digits that disappear ("104" → "88") roll out in place.
  const dropped = prevDigits.slice(0, Math.max(0, prevDigits.length - nextDigits.length));
  let fromRight = nextDigits.length;
  for (const char of next) {
    if (!isDigit(char)) {
      pairs.push([char, char]);
      continue;
    }
    if (dropped.length) pairs.push(...dropped.splice(0).map((d) => [d, '']));
    fromRight--;
    const old = prevDigits[prevDigits.length - 1 - fromRight] ?? '';
    pairs.push([old, char]);
  }
  return pairs;
}

function toNumber(text) {
  const n = parseFloat(String(text).replace(/[^\d.,-]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

/* ------------------------------------------------------------------- depth */

const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

/**
 * The library's signature for its hero surfaces: on a mouse, `card` tilts
 * towards the pointer, and whatever the component's CSS hangs on --ec-lift
 * rises off it, with a light where the pointer is. Values glide towards the
 * pointer each frame instead of jumping, and settle flat when it leaves.
 * Touch, keyboard and reduced motion get a still surface.
 *
 * Sets on `card`: --ec-tilt-x, --ec-tilt-y (deg), --ec-lift (0 to 1),
 * --ec-light-x, --ec-light-y (%). The CSS decides what they do. `host`
 * takes the pointer and must not itself be transformed, so the area under
 * the pointer stays still. Returns a function that removes it.
 */
export function depth(host, card, { max = 8, follow = 0.14 } = {}) {
  let frame = 0;
  let now = { x: 0, y: 0, lift: 0 };
  let goal = { x: 0, y: 0, lift: 0 };

  const tick = () => {
    for (const key of ['x', 'y', 'lift']) now[key] += (goal[key] - now[key]) * follow;
    if (goal.lx != null) {
      now.lx = now.lx == null ? goal.lx : now.lx + (goal.lx - now.lx) * follow * 1.5;
      now.ly = now.ly == null ? goal.ly : now.ly + (goal.ly - now.ly) * follow * 1.5;
    }
    const style = card.style;
    style.setProperty('--ec-tilt-x', `${now.y.toFixed(3)}deg`);
    style.setProperty('--ec-tilt-y', `${now.x.toFixed(3)}deg`);
    style.setProperty('--ec-lift', now.lift.toFixed(4));
    if (now.lx != null) {
      style.setProperty('--ec-light-x', `${(now.lx * 100).toFixed(2)}%`);
      style.setProperty('--ec-light-y', `${(now.ly * 100).toFixed(2)}%`);
    }
    const settled = ['x', 'y', 'lift'].every((key) => Math.abs(goal[key] - now[key]) < 0.002);
    if (settled && goal.lift === 0) {
      for (const name of ['--ec-tilt-x', '--ec-tilt-y', '--ec-lift']) style.removeProperty(name);
      now = { x: 0, y: 0, lift: 0 };
      frame = 0;
      return;
    }
    frame = settled ? 0 : requestAnimationFrame(tick);
  };
  const start = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };

  /** Point it by hand: x and y from 0 to 1 across the card. No arguments lets go. */
  const point = (x, y) => {
    if (x === undefined) goal = { ...goal, x: 0, y: 0, lift: 0 };
    else {
      const box = card.getBoundingClientRect();
      // Wide surfaces tilt less around the vertical axis, so the far edge
      // doesn't swing out further than the near one.
      const aspect = Math.min(1, box.height / box.width + 0.35);
      goal = { x: (x - 0.5) * 2 * max * aspect, y: -(y - 0.5) * 2 * max, lift: 1, lx: x, ly: y };
    }
    start();
  };

  const onMove = (event) => {
    if (event.pointerType !== 'mouse' || !finePointer.matches || motion.reduced(host)) return;
    const box = card.getBoundingClientRect();
    const clamp = (value) => Math.min(Math.max(value, 0), 1);
    point(clamp((event.clientX - box.left) / box.width), clamp((event.clientY - box.top) / box.height));
  };
  const onLeave = () => point();

  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerleave', onLeave);
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    host.removeEventListener('pointermove', onMove);
    host.removeEventListener('pointerleave', onLeave);
  };
  stop.point = point;
  return stop;
}

/* ------------------------------------------------------------------- money */

export function formatMoney(cents, currency = window.Shopify?.currency?.active || 'USD') {
  const locale = window.Shopify?.locale || document.documentElement.lang || undefined;
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100);
}

/* -------------------------------------------------------------------- cart */

export class CartError extends Error {
  constructor({ status = 0, code = 'unknown', message, available } = {}) {
    super(message || 'Something went wrong. Please try again.');
    this.name = 'CartError';
    this.status = status;
    this.code = code; // 'sold_out' | 'limit' | 'network' | 'unknown'
    this.available = available;
  }
}

/** Turns a Shopify Ajax error body into a CartError with a human message. */
export function toCartError(status, body = {}) {
  // Shipping and address errors come as { zip: ['is not valid…'] }.
  if (!body.description && !body.message && Object.values(body).some(Array.isArray)) return toShippingError(status, body);
  const message = body.description || body.message;
  const text = String(message || '').toLowerCase();
  let code = 'unknown';
  if (status === 422) code = /sold out|out of stock/.test(text) ? 'sold_out' : 'limit';
  const match = text.match(/(\d+)/);
  return new CartError({ status, code, message, available: match ? Number(match[1]) : undefined });
}

/** Shopify's shipping errors look like { zip: ['is not valid for United Kingdom'] }. */
export function toShippingError(status, body = {}) {
  const names = { zip: 'Postcode', country: 'Country', province: 'Region', error: '' };
  const [field, messages] = Object.entries(body).find(([, v]) => Array.isArray(v) && v.length) || [];
  const message = field ? `${names[field] ?? field} ${messages[0]}`.trim() : body.message || body.description;
  return new CartError({ status, code: 'unknown', message: message ? message[0].toUpperCase() + message.slice(1) + (message.endsWith('.') ? '' : '.') : undefined });
}

/** Default transport: Shopify's Ajax Cart API + Section Rendering API. */
export function shopifyTransport() {
  const root = window.Shopify?.routes?.root || '/';
  const json = async (url, init) => {
    let res;
    try {
      res = await fetch(url, {
        ...init,
        // A header set to undefined is left off (a form sets its own type).
        headers: Object.fromEntries(Object.entries({ 'Content-Type': 'application/json', Accept: 'application/json', ...init?.headers }).filter(([, value]) => value != null)),
      });
    } catch {
      throw new CartError({ code: 'network', message: NETWORK_MESSAGE });
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw toCartError(res.status, body);
    return body;
  };
  const withSections = (payload, sections) =>
    sections?.length ? { ...payload, sections: sections.join(','), sections_url: location.pathname } : payload;

  // A line item property can be a file (EC File upload). JSON can't carry
  // one, so such an add goes as a form, the way a product form with a file
  // field does. One item is sent in that form's own flat shape.
  const hasFile = (items) => items.some((item) => Object.values(item.properties || {}).some((value) => value instanceof Blob));
  const asForm = (items, sections) => {
    const form = new FormData();
    const single = items.length === 1;
    items.forEach((item, index) => {
      const at = (name) => (single ? name : `items[${index}][${name}]`);
      form.append(at('id'), item.id);
      form.append(at('quantity'), item.quantity ?? 1);
      if (item.selling_plan) form.append(at('selling_plan'), item.selling_plan);
      for (const [key, value] of Object.entries(item.properties || {})) {
        const name = single ? `properties[${key}]` : `items[${index}][properties][${key}]`;
        value instanceof Blob ? form.append(name, value, value.name || 'file') : form.append(name, value);
      }
    });
    if (sections?.length) {
      form.append('sections', sections.join(','));
      form.append('sections_url', location.pathname);
    }
    return form;
  };

  return {
    getCart: () => json(`${root}cart.js`),
    add: (items, sections) =>
      hasFile(items)
        ? // No Content-Type of our own: the browser writes the multipart boundary.
          json(`${root}cart/add.js`, { method: 'POST', body: asForm(items, sections), headers: { 'Content-Type': undefined } })
        : json(`${root}cart/add.js`, { method: 'POST', body: JSON.stringify(withSections({ items }, sections)) }),
    change: (line, sections) => json(`${root}cart/change.js`, { method: 'POST', body: JSON.stringify(withSections(line, sections)) }),
    update: (payload, sections) => json(`${root}cart/update.js`, { method: 'POST', body: JSON.stringify(withSections(payload, sections)) }),
    // Shipping rates for an address: Shopify works them out in the background,
    // so prepare, then ask until they're ready.
    shippingRates: async ({ country, province = '', zip = '' }) => {
      const query = new URLSearchParams({
        'shipping_address[country]': country,
        'shipping_address[province]': province,
        'shipping_address[zip]': zip,
      }).toString();
      let res;
      try {
        res = await fetch(`${root}cart/prepare_shipping_rates.json?${query}`, { method: 'POST' });
      } catch {
        throw new CartError({ code: 'network', message: NETWORK_MESSAGE });
      }
      if (!res.ok) throw toShippingError(res.status, await res.json().catch(() => ({})));
      for (let attempt = 0; attempt < 20; attempt++) {
        const poll = await fetch(`${root}cart/async_shipping_rates.json?${query}`).catch(() => null);
        if (poll?.ok) {
          const body = await poll.json().catch(() => null);
          if (body?.shipping_rates) return body.shipping_rates;
        } else if (poll && poll.status !== 202) {
          throw toShippingError(poll.status, await poll.json().catch(() => ({})));
        }
        await new Promise((r) => setTimeout(r, 500));
      }
      throw new CartError({ message: 'Shipping rates are taking a while. Please try again.' });
    },
    renderSections: async (ids) => {
      const res = await fetch(`${location.pathname}?sections=${ids.map(encodeURIComponent).join(',')}`);
      if (!res.ok) throw new CartError({ status: res.status, message: 'Could not refresh the cart.' });
      return res.json();
    },
  };
}

const NETWORK_MESSAGE = 'Connection lost. Check your internet and try again.';

/** Whatever a transport throws, components always receive a CartError. */
function normalizeError(error) {
  if (error instanceof CartError) return error;
  if (error?.code === 'network' || error instanceof TypeError) return new CartError({ code: 'network', message: NETWORK_MESSAGE });
  if (error && 'status' in error) return toCartError(error.status, error.body);
  return new CartError({ message: error?.message });
}

/**
 * The cart adapter. Every component talks to this; nothing else calls fetch.
 * Requests run one at a time so rapid taps can't race each other.
 */
export function createCart(transport) {
  let queue = Promise.resolve();
  const enqueue = (task) => {
    const guarded = () => Promise.resolve().then(task).catch((e) => Promise.reject(normalizeError(e)));
    const run = queue.then(guarded, guarded);
    queue = run.catch(() => {});
    return run;
  };

  const themeSections = () => (document.getElementById('cart-icon-bubble') ? ['cart-icon-bubble'] : []);
  const merge = (a = [], b = []) => [...new Set([...a, ...b])];

  // One cart per [data-ec-store] (previews); a theme only ever uses ''.
  const carts = new Map();
  return bound('');

  function bound(store) {
    if (carts.has(store)) return carts.get(store);
    const t = (store && transport.for?.(store)) || transport;

    async function finish(source, cart, sections, extra = {}) {
      const result = { cart, sections: sections || {}, ...extra };
      emit(document, 'ec:cart:updated', { ...result, source, store });
      if (!store) syncTheme(cart, result.sections);
      return result;
    }

    const api = {
      store,
      /** The cart `el` belongs to: its own inside [data-ec-store], else this one. */
      for: (el) => bound(storeName(el)),

      get: () => enqueue(() => t.getCart()),

      add(items, { sections, source = 'add' } = {}) {
        return enqueue(async () => {
          const res = await t.add(items, merge(sections, themeSections()));
          const cart = await t.getCart();
          haptic(document.body, 'success');
          return finish(source, cart, res.sections, { added: res.items || [res] });
        });
      },

      change({ key, quantity }, { sections, source = 'change' } = {}) {
        return enqueue(async () => {
          const cart = await t.change({ id: key, quantity }, merge(sections, themeSections()));
          return finish(source, cart, cart.sections);
        });
      },

      /** Shipping rates for an address: [{ name, price, delivery_days }]. Changes nothing. */
      shippingRates(address) {
        return enqueue(() => t.shippingRates(address));
      },

      /** Saves the cart note (gift messages, delivery instructions). */
      updateNote(note, { source = 'note' } = {}) {
        return enqueue(async () => {
          const cart = await t.update({ note });
          emit(document, 'ec:cart:updated', { cart, sections: {}, source, store });
          return { cart };
        });
      },

      /**
       * Saves cart attributes (a gift message, a delivery preference). They show
       * on the order as "Additional details". An empty string removes one.
       */
      attributes(attributes, { sections, source = 'attributes' } = {}) {
        return enqueue(async () => {
          const cart = await t.update({ attributes }, merge(sections, themeSections()));
          return finish(source, cart, cart.sections);
        });
      },

      /**
       * Sets the cart's discount codes (Shopify replaces the whole list). Shopify
       * decides what each is worth: codes come back in `cart.discount_codes`
       * with `applicable: false` when they can't be used.
       */
      discounts(codes, { sections, source = 'discount' } = {}) {
        return enqueue(async () => {
          const cart = await t.update({ discount: codes.join(',') }, merge(sections, themeSections()));
          return finish(source, cart, cart.sections);
        });
      },

      remove(key, opts) {
        return this.change({ key, quantity: 0 }, { source: 'remove', ...opts });
      },

      renderSections: (ids) => enqueue(() => t.renderSections(ids)),
    };
    carts.set(store, api);
    return api;
  }
}

/** Keeps the host theme's own cart UI in step with ours. Best effort. */
function syncTheme(cart, sections) {
  // Dawn: header bubble is a section we asked for.
  const bubble = document.getElementById('cart-icon-bubble');
  const html = sections?.['cart-icon-bubble'];
  if (bubble && html) {
    const fresh = new DOMParser().parseFromString(html, 'text/html').querySelector('.shopify-section');
    if (fresh) bubble.innerHTML = fresh.innerHTML;
  }
  if (typeof window.publish === 'function') {
    window.publish('cart-update', { source: 'ecomcanvas', cartData: cart });
  }
  // Horizon: listens for Shopify's standard lines-update event.
  const event = new Event('shopify:cart:lines-update', { bubbles: true });
  event.promise = Promise.resolve({ cart: { totalQuantity: cart.item_count }, detail: { itemCount: cart.item_count, source: 'ecomcanvas' } });
  document.dispatchEvent(event);
}

ec.cart ||= createCart(ec.transport || shopifyTransport());
ec.motion = motion;
ec.swap = swap;
ec.nudge = nudge;
ec.busy = busy;
ec.announce = announce;
ec.roll = roll;

export const cart = ec.cart;
export default ec;
