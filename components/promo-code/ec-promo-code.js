import { define, emit, announce, motion, roll } from './ec-core.js';

/**
 * <ec-promo-code>
 * The code is dialled in the first time it is seen. Pressing the field copies the code; its icon becomes a tick for a moment.
 * "Apply" asks Shopify to remember the code (its /discount/CODE link)
 * without leaving the page, then the button reads "Applied" and the small
 * print says the discount is waiting at checkout. Without JavaScript the
 * Apply link still works: it applies the code and comes back to this page.
 */
class EcPromoCode extends HTMLElement {
  #timer = 0;
  #revealTimer = 0;
  #terms = null;
  #seen = null;
  #applying = false;

  connectedCallback() {
    this.addEventListener('click', this.#onClick);
    // The first time the code is fully in view, it is dialled in.
    const value = this.querySelector('[data-ec-prc-value]');
    if (!value || this.hasAttribute('data-hold') || !('IntersectionObserver' in window) || motion.reduced(this)) return;
    value.textContent = this.code.replace(/\S/g, '•');
    this.#seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        this.#seen.disconnect();
        this.#seen = null;
        this.#revealTimer = setTimeout(() => this.reveal(), 200);
      },
      { threshold: 1 },
    );
    this.#seen.observe(value);
  }

  disconnectedCallback() {
    clearTimeout(this.#timer);
    clearTimeout(this.#revealTimer);
    this.#seen?.disconnect();
  }

  /** Dial the code in, character by character. Plays by itself on first view. */
  reveal({ again = false } = {}) {
    const value = this.querySelector('[data-ec-prc-value]');
    if (!value) return;
    if (again && !motion.reduced(this)) value.textContent = this.code.replace(/\S/g, '•');
    roll(value, this.code, { direction: 1 });
  }

  get code() {
    return this.dataset.code;
  }

  /** Copy the code, and say so. */
  async copy() {
    try {
      await navigator.clipboard.writeText(this.code);
    } catch {
      return false;
    }
    this.flash();
    announce(this.dataset.labelCopied);
    emit(this, 'ec:promo-code:copy', { code: this.code });
    return true;
  }

  /** The "copied" moment by itself: the icon becomes a tick, then returns. */
  flash() {
    this.toggleAttribute('data-copied', true);
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.removeAttribute('data-copied'), 1800);
  }

  get applied() {
    return this.hasAttribute('data-applied');
  }
  /** Mark the code as applied: the button and the small print say so. */
  set applied(value) {
    const on = Boolean(value);
    if (on === this.applied) return;
    const link = this.querySelector('[data-ec-prc-apply]');
    const terms = this.querySelector('[data-ec-prc-terms]');
    this.toggleAttribute('data-applied', on);
    const ring = this.querySelector('.ec-prc__ring');
    if (on && ring && !motion.reduced(this)) {
      motion.animate(
        ring,
        [
          { transform: 'scale(1)', opacity: 0.8 },
          { transform: 'scale(1.18, 1.45)', opacity: 0 },
        ],
        { duration: 520, delay: 80, easing: 'out' },
      );
    }
    if (on) link?.setAttribute('aria-disabled', 'true');
    else link?.removeAttribute('aria-disabled');
    link?.querySelector('[data-face="apply"]')?.toggleAttribute('aria-hidden', on);
    link?.querySelector('[data-face="done"]')?.toggleAttribute('aria-hidden', !on);
    if (!terms) return;
    if (on) {
      this.#terms = terms.textContent;
      terms.textContent = this.dataset.labelApplied;
    } else if (this.#terms !== null) {
      terms.textContent = this.#terms;
    }
  }

  /** Ask Shopify to hold the code for checkout. */
  async apply() {
    const link = this.querySelector('[data-ec-prc-apply]');
    if (!link || this.applied || this.#applying) return;
    this.#applying = true;
    try {
      const response = await fetch(link.href, { credentials: 'same-origin' });
      if (!response.ok) throw new Error(String(response.status));
    } catch {
      // Let the link do it the ordinary way.
      location.assign(link.href);
      return;
    } finally {
      this.#applying = false;
    }
    this.applied = true;
    announce(this.dataset.labelApplied);
    emit(this, 'ec:promo-code:apply', { code: this.code });
  }

  #onClick = (event) => {
    if (event.target.closest('[data-ec-prc-copy]')) this.copy();
    else if (event.target.closest('[data-ec-prc-apply]')) {
      event.preventDefault();
      this.apply();
    }
  };
}

define('ec-promo-code', EcPromoCode);
export default EcPromoCode;
