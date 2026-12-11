import { define, emit, motion } from './ec-core.js';

/**
 * <ec-swatches>
 * Hover (on a real pointer) previews a colour's image on the card; leaving
 * the row returns to the chosen one. Clicking chooses: the ring moves, the
 * card's links point at that variant, and ec:card:variant tells EC Quick add.
 */
class EcSwatches extends HTMLElement {
  #image = null;
  #shown = null; // src currently on the card
  #original = null;
  #previewTimer = 0;

  connectedCallback() {
    this.addEventListener('click', this.#onClick);
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      this.addEventListener('pointerover', this.#onOver);
      this.addEventListener('pointerleave', this.#onLeave);
    }
  }

  disconnectedCallback() {
    clearTimeout(this.#previewTimer);
  }

  get selected() {
    return this.querySelector('.ec-sw__swatch[aria-pressed="true"]');
  }

  /** The card's main image: the first one in the nearest ancestor that has one. */
  get image() {
    if (this.#image?.isConnected) return this.#image;
    let node = this.parentElement;
    while (node && node !== document.body) {
      const img = [...node.querySelectorAll('img')].find((i) => !this.contains(i) && !i.classList.contains('ec-sw-incoming'));
      if (img) return (this.#image = img);
      node = node.parentElement;
    }
    return null;
  }

  #onOver = (event) => {
    const swatch = event.target.closest('.ec-sw__swatch');
    if (!swatch) return;
    clearTimeout(this.#previewTimer);
    this.#show(swatch.dataset.image);
  };

  #onLeave = () => {
    // A short grace period so moving between dots doesn't flash the original.
    clearTimeout(this.#previewTimer);
    this.#previewTimer = setTimeout(() => this.#show(this.selected?.dataset.image), 120);
  };

  #onClick = (event) => {
    const swatch = event.target.closest('.ec-sw__swatch');
    if (!swatch || swatch === this.selected) return;
    this.selected?.setAttribute('aria-pressed', 'false');
    swatch.setAttribute('aria-pressed', 'true');
    this.#show(swatch.dataset.image);

    const id = swatch.dataset.variantId;
    const url = `${this.dataset.productUrl}?variant=${id}`;
    let card = this.parentElement;
    while (card && !card.querySelector(`a[href^="${this.dataset.productUrl}"]:not(.ec-sw__more)`)) card = card.parentElement;
    card?.querySelectorAll(`a[href^="${this.dataset.productUrl}"]:not(.ec-sw__more)`).forEach((a) => (a.href = url));

    const options = JSON.parse(swatch.dataset.options || '[]');
    emit(swatch, 'ec:card:variant', { variant: { id: Number(id), options } });
  };

  /** Cross-fades the card image to `src`; the old one stays underneath. */
  #show(src) {
    const img = this.image;
    if (!img || !src) return;
    this.#original ??= img.currentSrc || img.src;
    if (src === (this.#shown ?? this.#original)) return;
    this.#shown = src;

    img.parentElement.querySelectorAll('.ec-sw-incoming').forEach((n) => n.remove());
    const incoming = img.cloneNode();
    incoming.removeAttribute('srcset');
    incoming.removeAttribute('sizes');
    incoming.removeAttribute('loading');
    incoming.className = 'ec-sw-incoming';
    incoming.alt = '';
    incoming.src = src;
    const settle = () => {
      if (this.#shown !== src) return incoming.remove();
      img.removeAttribute('srcset');
      img.src = src;
      incoming.remove();
    };
    img.after(incoming);
    const fade = () => {
      if (motion.reduced(this)) return settle();
      motion.animate(incoming, [{ opacity: 0 }, { opacity: 1 }], { duration: 'dur-enter', easing: 'out' }).finished.then(settle, () => {});
    };
    incoming.complete ? fade() : incoming.addEventListener('load', fade, { once: true });
  }
}

define('ec-swatches', EcSwatches);
export default EcSwatches;
