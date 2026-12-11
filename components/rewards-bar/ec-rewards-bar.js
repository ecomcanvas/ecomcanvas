import { emit, define, motion, announce, roll, swap, sameStore } from './ec-core.js';

/**
 * <ec-rewards-bar>
 * Progress toward free shipping and gift tiers. Liquid renders the bar at the
 * right fill with the right message; this script follows the cart from then
 * on (ec:cart:updated), or a `subtotal` attribute when it's driven by hand.
 */
class EcRewardsBar extends HTMLElement {
  static observedAttributes = ['subtotal'];

  #tiers = [];
  #subtotal = 0;
  #progress = 0;
  #timers = [];
  #reached = new Set();
  #ready = false;

  connectedCallback() {
    const data = this.querySelector('script[data-ec-tiers]');
    const rate = Number(window.Shopify?.currency?.rate) || 1;
    // Thresholds are set in the store's currency; convert for the shopper's.
    this.#tiers = (data ? JSON.parse(data.textContent) : [])
      .map((t, i) => ({ ...t, index: i, threshold: Math.round(t.threshold * rate) }))
      .sort((a, b) => a.threshold - b.threshold);
    if (!this.#tiers.length) return;

    this.bar = this.querySelector('.ec-rb__track');
    this.messages = this.querySelector('.ec-rb__messages');
    this.markers = [...this.querySelectorAll('.ec-rb__marker')];
    this.#subtotal = Number(this.getAttribute('subtotal')) || 0;
    for (const t of this.#tiers) if (this.#subtotal >= t.threshold) this.#reached.add(t.index);
    this.#progress = Math.min(1, this.#subtotal / this.#max);

    document.addEventListener('ec:cart:updated', this.#onCart);
    this.#ready = true;
    this.#update({ animate: false });
  }

  disconnectedCallback() {
    this.#timers.forEach(clearTimeout);
    document.removeEventListener('ec:cart:updated', this.#onCart);
    this.#ready = false;
  }

  attributeChangedCallback(_name, from, to) {
    if (!this.#ready || from === to) return;
    this.#subtotal = Number(to) || 0;
    this.#update({ animate: true });
  }

  /* ------------------------------------------------------------- API */

  get subtotal() {
    return this.#subtotal;
  }
  set subtotal(cents) {
    this.setAttribute('subtotal', Math.max(0, Math.round(cents)));
  }
  get tiers() {
    return this.#tiers.map((t) => ({ ...t, reached: this.#subtotal >= t.threshold }));
  }

  /* -------------------------------------------------------- internals */

  #onCart = (event) => {
    if (this.hasAttribute('manual') || !sameStore(this, event)) return;
    const cart = event.detail?.cart;
    if (cart) this.subtotal = cart.items_subtotal_price ?? cart.total_price ?? 0;
  };

  get #max() {
    return this.#tiers[this.#tiers.length - 1].threshold;
  }

  #update({ animate }) {
    const from = this.#progress;
    const to = Math.min(1, this.#subtotal / this.#max);
    this.#progress = to;
    this.style.setProperty('--ec-rb-progress', to.toFixed(4));
    this.bar?.setAttribute('aria-valuenow', String(Math.min(this.#subtotal, this.#max)));

    this.#timers.forEach(clearTimeout);
    this.#timers = [];
    const travel = animate && !motion.reduced(this) && from !== to;
    const duration = motion.duration(this, 'dur-panel');
    const curve = getComputedStyle(this).getPropertyValue('--ec-ease-out');
    const railWidth = this.querySelector('.ec-rb__rail')?.clientWidth || 1;
    let firstCrossing = Infinity;

    for (const tier of this.#tiers) {
      const now = this.#subtotal >= tier.threshold;
      const was = this.#reached.has(tier.index);
      const marker = this.markers.find((m) => Number(m.dataset.tier) === tier.index);
      if (now === was) {
        marker?.toggleAttribute('data-reached', now);
        if (tier === this.#tiers[this.#tiers.length - 1]) this.toggleAttribute('data-complete', now);
        continue;
      }
      if (now) this.#reached.add(tier.index);
      else this.#reached.delete(tier.index);
      emit(this, now ? 'ec:rewards:tier-reached' : 'ec:rewards:tier-lost', { tier });
      if (now && animate) this.#announceUnlocked(tier);

      const last = tier === this.#tiers[this.#tiers.length - 1];
      const flip = () => {
        marker?.toggleAttribute('data-reached', now);
        if (last) this.toggleAttribute('data-complete', now);
        if (now && travel) this.#celebrate(marker);
      };
      if (!travel || !marker) {
        flip();
        continue;
      }
      // The marker changes the moment the eased fill actually reaches it.
      const at = marker.offsetLeft / railWidth;
      const share = Math.min(1, Math.max(0, (at - from) / (to - from)));
      const delay = easeInverse(curve, share) * duration;
      firstCrossing = Math.min(firstCrossing, delay);
      // An icon bead is knocked over like a coin as the fill hits it; it
      // changes face a beat later, when it is edge-on.
      const lead = now && marker.hasAttribute('data-icon') ? motion.duration(this, 'dur-press') : 0;
      if (lead) this.#timers.push(setTimeout(() => this.#turn(marker, lead), delay));
      this.#timers.push(setTimeout(flip, delay + lead));
    }

    // A new goal is announced when the fill gets to the tier that changed it,
    // not before. A changing amount alone rolls straight away.
    const current = this.messages.querySelector('.ec-rb__message:not(.ec-rb__sizer):not([data-leaving])');
    const goalChanges = current?.dataset.key !== this.#currentMessage().key;
    if (goalChanges && Number.isFinite(firstCrossing) && firstCrossing > 0) {
      this.#timers.push(setTimeout(() => this.#renderMessage(animate), firstCrossing));
    } else {
      this.#renderMessage(animate);
    }
  }

  /** Which message should show, and the amount still to go. */
  #currentMessage() {
    const next = this.#tiers.find((t) => this.#subtotal < t.threshold);
    if (this.#subtotal <= 0 && next) {
      return {
        key: 'start',
        template: this.dataset.labelStart || 'Spend [amount] to unlock [reward]',
        reward: next.reward,
        amount: money(next.threshold),
      };
    }
    if (next) {
      return {
        key: `progress-${next.index}`,
        template: this.dataset.labelProgress || '[amount] away from [reward]',
        reward: next.reward,
        amount: money(next.threshold - this.#subtotal),
      };
    }
    const locale = window.Shopify?.locale || document.documentElement.lang || undefined;
    const all = new Intl.ListFormat(locale, { type: 'conjunction' }).format(this.#tiers.map((t) => t.reward));
    return { key: 'done', template: this.dataset.labelDone || 'You’ve unlocked [reward]', reward: all, amount: '' };
  }

  #renderMessage(animate) {
    const message = this.#currentMessage();
    const current = this.messages.querySelector('.ec-rb__message:not(.ec-rb__sizer):not([data-leaving])');
    this.bar?.setAttribute('aria-valuetext', fill(message).text);

    // Same message, new amount: just roll the number.
    if (current && current.dataset.key === message.key) {
      const amount = current.querySelector('.ec-rb__amount');
      if (amount) animate ? roll(amount, message.amount) : (amount.textContent = message.amount);
      return;
    }

    const next = document.createElement('p');
    next.className = 'ec-rb__message';
    next.dataset.key = message.key;
    next.innerHTML = fill(message).html;
    this.messages.append(next);
    if (!current) return;
    current.dataset.leaving = '';
    // Forward (closer to everything) lifts up; going back drops down, like the digits.
    const direction = order(message.key) >= order(current.dataset.key) ? 1 : -1;
    if (animate) swap(current, next, { direction }).then(() => current.remove());
    else current.remove();
  }

  #announceUnlocked(tier) {
    announce((this.dataset.labelUnlocked || 'Unlocked [reward]').replace('[reward]', tier.reward));
  }

  /** The signature moment: the fill knocks an icon bead over. It turns
   *  edge-on in `lead` ms (the face changes there, when the caller flips
   *  data-reached), comes round tick side up a little too big, and settles. */
  #turn(marker, lead) {
    const settle = motion.duration(this, 'dur-panel') * 1.3;
    const total = lead + settle;
    marker.setAttribute('data-turning', '');
    const turn = marker.animate(
      [
        { scale: '1 1', easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },
        { scale: '0.05 1.06', offset: lead / total, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
        { scale: '1.22 1.22', offset: (lead + settle * 0.5) / total, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
        { scale: '1 1' },
      ],
      { duration: total },
    );
    const done = () => marker.removeAttribute('data-turning');
    turn.onfinish = done;
    turn.oncancel = done;
  }

  /** As the fill arrives: a plain dot grows past its size and settles (an
   *  icon bead is already turning, see #turn), and a ring opens out from
   *  the marker once, the same ring the wishlist heart throws. */
  #celebrate(marker) {
    if (!marker) return;
    if (!marker.hasAttribute('data-icon')) {
      motion.animate(marker, [{ scale: '0.32' }, { scale: '1.25', offset: 0.45 }, { scale: '1' }], {
        duration: 'dur-panel',
        easing: 'out',
      });
    }

    const ring = this.querySelector('.ec-rb__ring');
    if (ring) {
      ring.style.left = `${marker.offsetLeft}px`;
      motion.animate(
        ring,
        [
          { opacity: 0.9, transform: 'translate(-50%, -50%) scale(1)' },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(2.4)' },
        ],
        { duration: 560, easing: 'out', delay: 60 },
      );
    }

    if (this.hasAttribute('burst')) this.#burst(marker);
  }

  /** Optional (off by default): eight small dots scatter from the marker. */
  #burst(marker) {
    const layer = document.createElement('span');
    layer.className = 'ec-rb__burst';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.left = `${marker.offsetLeft}px`;
    this.querySelector('.ec-rb__rail').append(layer);
    const dots = Array.from({ length: 8 }, (_, i) => {
      const dot = document.createElement('i');
      layer.append(dot);
      const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
      const start = marker.offsetWidth / 2 + 1; // from the bead's edge, not over its tick
      const distance = start + 8 + Math.random() * 7;
      return motion.animate(
        dot,
        [
          { transform: `translate(calc(-50% + ${Math.cos(angle) * start}px), calc(-50% + ${Math.sin(angle) * start}px)) scale(1)`, opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px), calc(-50% + ${Math.sin(angle) * distance}px)) scale(0.4)`, opacity: 0 },
        ],
        { duration: 560, easing: 'out' },
      ).finished;
    });
    Promise.all(dots).finally(() => layer.remove());
  }
}

/** Where a message sits on the way to everything: start, each tier, done. */
function order(key = '') {
  if (key === 'start') return -1;
  if (key === 'done') return Infinity;
  return Number(key.split('-')[1]) || 0;
}

/** Money for messages: whole amounts drop their pence ("£75", "£6.40"). */
function money(cents) {
  const currency = window.Shopify?.currency?.active || 'USD';
  const locale = window.Shopify?.locale || document.documentElement.lang || undefined;
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(cents / 100);
}

/**
 * For an easing curve, when (0–1 of the duration) the output reaches `y`.
 * Used to land a marker's change on the frame the fill gets there.
 */
function easeInverse(curve, y) {
  const m = String(curve).match(/cubic-bezier\(([^)]+)\)/);
  if (!m) return y;
  const [x1, y1, x2, y2] = m[1].split(',').map(Number);
  const point = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (point(y1, y2, mid) < y) lo = mid;
    else hi = mid;
  }
  return point(x1, x2, (lo + hi) / 2);
}

/** Fills a message template. Amount is wrapped so it can roll later. */
function fill({ template, reward, amount }) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const withReward = template.replace('[reward]', reward);
  return {
    text: withReward.replace('[amount]', amount),
    html: esc(withReward).replace('[amount]', `<span class="ec-rb__amount" data-ec-num>${esc(amount)}</span>`),
  };
}

define('ec-rewards-bar', EcRewardsBar);
export default EcRewardsBar;
