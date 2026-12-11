import { emit, define, motion, announce, roll, swap, storeKey, haptic } from './ec-core.js';

/*
 * The wishlist lives in this browser (localStorage), as a list of product
 * handles. No app, no account. Every <ec-wishlist-button> and
 * <ec-wishlist-count> on the page, and in other tabs, stays in step.
 * Inside [data-ec-store] they keep a separate list (see storeKey).
 */
const KEY = 'ec-wishlist';
const lists = new Map();

function list(key = KEY) {
  if (lists.has(key)) return lists.get(key);
  let memory = null; // fallback when storage is unavailable
  const read = () => {
    try {
      const items = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(items) ? items : [];
    } catch {
      return [];
    }
  };
  const current = () => memory ?? read();
  const api = {
    key,
    get items() {
      return current();
    },
    has(handle) {
      return current().includes(handle);
    },
    toggle(handle, on = !this.has(handle)) {
      const items = current().filter((h) => h !== handle);
      if (on) items.unshift(handle);
      memory = items;
      try {
        localStorage.setItem(key, JSON.stringify(items));
      } catch {
        // Private mode or blocked storage: the hearts still work for this page.
      }
      document.dispatchEvent(new CustomEvent('ec:wishlist:change', { detail: { key, handle, saved: on, items } }));
      return on;
    },
    forget() {
      memory = null;
    },
  };
  lists.set(key, api);
  return api;
}

export const wishlist = list();
/** The list an element belongs to. */
wishlist.for = (el) => list(storeKey(el, KEY));
(window.ecomcanvas ||= {}).wishlist = wishlist;

// Another tab changed it
window.addEventListener('storage', (event) => {
  if (event.key !== KEY && !event.key?.startsWith(`${KEY}:`)) return;
  const changed = list(event.key);
  changed.forget();
  document.dispatchEvent(new CustomEvent('ec:wishlist:change', { detail: { key: event.key, items: changed.items, external: true } }));
});

/* ------------------------------------------------------------- button */

class EcWishlistButton extends HTMLElement {
  connectedCallback() {
    this.button = this.querySelector('button');
    if (!this.button) return;
    this.list = wishlist.for(this);
    this.button.addEventListener('click', this.#onClick);
    document.addEventListener('ec:wishlist:change', this.#onChange);
    // The server can't know what's saved in this browser: catch up without motion.
    this.#render(false);
  }

  disconnectedCallback() {
    document.removeEventListener('ec:wishlist:change', this.#onChange);
  }

  get handle() {
    return this.getAttribute('handle');
  }

  get saved() {
    return this.list.has(this.handle);
  }

  #onClick = (event) => {
    event.preventDefault(); // it may sit inside a card link
    event.stopPropagation();
    const saved = this.list.toggle(this.handle);
    if (saved) haptic(this, 'success');
    const title = this.dataset.productTitle || 'Item';
    announce(saved ? `${title} saved to your wishlist.` : `${title} removed from your wishlist.`);
    emit(this, saved ? 'ec:wishlist:add' : 'ec:wishlist:remove', { handle: this.handle, key: this.list.key });
  };

  #onChange = (event) => {
    if (event.detail?.key !== this.list.key) return;
    if (event.detail?.handle && event.detail.handle !== this.handle) return;
    // Animate the one that was pressed; others with the same product just follow.
    const pressedHere = this.contains(document.activeElement) || this.matches(':hover');
    this.#render(pressedHere && !event.detail?.external);
  };

  #render(animate) {
    const on = this.saved;
    if (this.button.getAttribute('aria-pressed') === String(on)) return;
    this.button.setAttribute('aria-pressed', String(on));
    this.toggleAttribute('data-saved', on);

    const label = this.querySelector('.ec-wl__label');
    if (label) {
      const now = label.querySelector('[data-ec-wl-text]:not([data-leaving])');
      const next = document.createElement('span');
      next.dataset.ecWlText = '';
      next.textContent = on ? this.dataset.labelSaved || 'Saved' : this.dataset.labelSave || 'Save';
      label.append(next);
      now.dataset.leaving = '';
      if (animate) swap(now, next).then(() => now.remove());
      else now.remove();
    }

    const fill = this.querySelector('.ec-wl__fill');
    if (!animate || !fill || motion.reduced(this)) return;
    if (on) this.#celebrate(fill);
    else motion.animate(fill, [{ scale: '1', opacity: 1 }, { scale: '0.5', opacity: 0 }], { duration: 'dur-exit', easing: 'in' });
  }

  // Saved: a heartbeat, a ring, and a few dots of confetti.
  #celebrate(fill) {
    const heart = this.querySelector('.ec-wl__heart');
    // The fill arrives at once; the whole heart dips, pops and settles.
    motion.animate(fill, [{ scale: '0.6', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 'dur-hover', easing: 'out' });
    // Each beat has its own easing; one curve over the whole thing would
    // squash the dip into the first few milliseconds.
    const out = 'cubic-bezier(0.23, 1, 0.32, 1)';
    heart.animate(
      [
        { transform: 'scale(1)', easing: 'ease-out' },
        { transform: 'scale(0.8)', offset: 0.2, easing: out },
        { transform: 'scale(1.24)', offset: 0.55, easing: 'ease-in-out' },
        { transform: 'scale(0.96)', offset: 0.8, easing: 'ease-out' },
        { transform: 'scale(1)' },
      ],
      { duration: 480, easing: 'linear' },
    );

    heart.querySelector('.ec-wl__burst')?.remove();
    const burst = document.createElement('span');
    burst.className = 'ec-wl__burst';
    const size = heart.getBoundingClientRect().width || 18;

    const ring = document.createElement('span');
    ring.className = 'ec-wl__ring';
    burst.append(ring);
    ring.animate([{ transform: 'scale(0.5)', opacity: 0.7 }, { transform: 'scale(2.1)', opacity: 0 }], { duration: 460, delay: 100, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });

    // Eight dots, evenly round the heart with a little wobble, in three tints.
    const tints = ['var(--_love)', 'color-mix(in oklch, var(--_love) 55%, white)', 'oklch(0.84 0.15 85)'];
    const count = 8;
    const turn = Math.random() * 360;
    let last = null;
    for (let i = 0; i < count; i += 1) {
      const dot = document.createElement('span');
      dot.className = 'ec-wl__dot';
      dot.style.setProperty('--_size', `${i % 2 ? 3 : 4.5}px`);
      dot.style.setProperty('--_tint', tints[i % tints.length]);
      const angle = ((turn + (360 / count) * i + (Math.random() * 16 - 8)) * Math.PI) / 180;
      const reach = size * (1.15 + Math.random() * 0.45);
      const from = size * 0.45;
      const at = (r) => `translate(${(Math.cos(angle) * r).toFixed(1)}px, ${(Math.sin(angle) * r).toFixed(1)}px)`;
      burst.append(dot);
      const duration = 520 + Math.random() * 140;
      const delay = 120 + i * 8;
      // Out fast then drifting; seen for most of the way, gone by the end.
      last = dot.animate([{ transform: `${at(from)} scale(0.6)` }, { transform: `${at(reach)} scale(0.4)` }], { duration, delay, easing: out });
      dot.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration, delay, easing: 'linear' });
    }
    heart.append(burst);
    last?.finished.catch(() => {}).then(() => burst.remove());
  }
}

/* -------------------------------------------------------------- count */

class EcWishlistCount extends HTMLElement {
  connectedCallback() {
    this.number = this.querySelector('[data-ec-num]') || this;
    this.list = wishlist.for(this);
    document.addEventListener('ec:wishlist:change', this.#onChange);
    this.#render(false);
  }

  disconnectedCallback() {
    document.removeEventListener('ec:wishlist:change', this.#onChange);
  }

  #onChange = (event) => event.detail?.key === this.list.key && this.#render(true);

  #render(animate) {
    const count = this.list.items.length;
    this.toggleAttribute('data-empty', count === 0);
    if (animate) roll(this.number, String(count));
    else this.number.textContent = String(count);
  }
}

define('ec-wishlist-button', EcWishlistButton);
define('ec-wishlist-count', EcWishlistCount);
