import { define, emit, swap } from './ec-core.js';

/**
 * <ec-sticky-atc>
 * Slides up from the bottom once the page's main add to cart button has
 * scrolled out of view above, and away again when it comes back. Inside is a
 * compact <ec-add-to-cart> in the same section, so it follows the variant
 * picker and quantity stepper exactly as the main button does.
 *
 * Showing and hiding are CSS transitions on [data-visible], so a quick scroll
 * back and forth reverses smoothly mid-way. While hidden it's visibility:
 * hidden: out of the tab order and unheard by screen readers.
 */
class EcStickyAtc extends HTMLElement {
  #observer = null;
  #scope = null;

  connectedCallback() {
    this.#scope = this.closest('[data-ec-scope]') || this.closest('.shopify-section') || document;
    this.#scope.addEventListener('ec:variant:change', this.#onVariant);

    if (this.hasAttribute('static')) {
      // Previews (the playground, the theme editor's block picker) show it in place.
      if (!this.hasAttribute('data-visible')) this.toggleAttribute('data-visible', true);
      return;
    }

    const selector = this.getAttribute('watch') || 'ec-add-to-cart';
    const target =
      [...this.#scope.querySelectorAll(selector)].find((el) => !this.contains(el)) ||
      [...document.querySelectorAll(selector)].find((el) => !this.contains(el));
    if (!target) return;

    this.#observer = new IntersectionObserver(([entry]) => {
      // Only once it has gone off the top: not before the shopper reaches it.
      this.visible = !entry.isIntersecting && entry.boundingClientRect.bottom < 0;
    });
    this.#observer.observe(target);
  }

  disconnectedCallback() {
    this.#observer?.disconnect();
    this.#scope?.removeEventListener('ec:variant:change', this.#onVariant);
  }

  get visible() {
    return this.hasAttribute('data-visible');
  }
  set visible(on) {
    if (on === this.visible) return;
    this.toggleAttribute('data-visible', on);
    emit(this, on ? 'ec:sticky:show' : 'ec:sticky:hide');
  }

  #onVariant = (event) => {
    const variant = event.detail?.variant;
    const holder = this.querySelector('.ec-sticky__variant');
    const text = variant && variant.title !== 'Default Title' ? variant.title : '';
    if (holder) {
      const current = holder.querySelector('span:not([data-leaving])');
      if (current && current.textContent !== text) {
        const next = document.createElement('span');
        next.textContent = text;
        holder.append(next);
        current.dataset.leaving = '';
        if (this.visible) swap(current, next).then(() => current.remove());
        else current.remove();
      }
    }
    const img = this.querySelector('.ec-sticky__media img');
    if (img && variant?.media?.src && img.getAttribute('src') !== variant.media.src) {
      img.src = variant.media.src;
      img.removeAttribute('srcset');
    }
  };
}

define('ec-sticky-atc', EcStickyAtc);
export default EcStickyAtc;
