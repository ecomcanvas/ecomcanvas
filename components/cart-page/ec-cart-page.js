import { define } from './ec-core.js';
import { EcCartLines } from './ec-cart-drawer.js';

/**
 * <ec-cart-page>
 * The full cart, on the cart template. The lines behave exactly as they do
 * in EC Cart drawer (EcCartLines): they arrive and leave smoothly,
 * quantities are sent once the shopper pauses, totals roll.
 *
 * On phones the summary sits under the lines, so a bar with the subtotal and
 * Check out waits at the bottom of the screen until the real button is in
 * view. Without this script the page is a plain form: number fields, an
 * Update button and Check out.
 */
class EcCartPage extends EcCartLines {
  #seen = null;
  #watch = null;
  #inView = true;
  #onScreen = false;

  connectedCallback() {
    super.connectedCallback();
    this.bar = this.querySelector('[data-ec-cpg-bar]');
    const button = this.querySelector('[data-ec-cpg-checkout]');
    if (!this.bar || !button) return;
    this.bar.hidden = false;
    this.#seen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === button) this.#inView = entry.isIntersecting;
        else this.#onScreen = entry.isIntersecting;
      }
      this.#syncBar();
    });
    this.#seen.observe(button);
    // Only while the cart itself is on screen (not once the shopper has
    // scrolled on to whatever the page has under it).
    this.#seen.observe(this);
    // An emptied cart has nothing to check out.
    this.#watch = new MutationObserver(() => this.#syncBar());
    this.#watch.observe(this, { attributes: true, attributeFilter: ['data-empty'] });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#seen?.disconnect();
    this.#watch?.disconnect();
  }

  #syncBar() {
    const show = this.#onScreen && !this.#inView && !this.hasAttribute('data-empty');
    this.bar.toggleAttribute('data-shown', show);
    this.bar.inert = !show;
  }
}

define('ec-cart-page', EcCartPage);
export default EcCartPage;
