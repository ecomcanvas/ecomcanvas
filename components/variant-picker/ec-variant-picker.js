import { emit, define, motion, announce, roll, swap } from './ec-core.js';

/**
 * <ec-variant-picker>
 * One fieldset of native radios per option. Liquid renders the selected
 * state, value states and the variants as JSON; this script keeps them in
 * step as the shopper picks, and tells the rest of the page via
 * ec:variant:change.
 */
class EcVariantPicker extends HTMLElement {
  #variants = [];
  #current = null;
  #source = 'pointer';
  #scope = null;
  #resize = null;
  #nextImage = null;

  connectedCallback() {
    const data = this.querySelector('script[data-ec-variants]');
    this.#variants = data ? JSON.parse(data.textContent) : [];
    this.options = [...this.querySelectorAll('.ec-vp__option')];
    if (!this.options.length) return;
    this.#scope = this.closest('[data-ec-scope]') || this.closest('.shopify-section') || document;
    this.#current = this.#match(this.selectedOptions);

    this.addEventListener('change', this.#onChange);
    this.addEventListener('pointerdown', this.#onPointer, { capture: true });
    this.addEventListener('keydown', this.#onKey, { capture: true });

    // Indicators take over from the CSS :checked ring once they're in place.
    this.#placeIndicators(false);
    this.toggleAttribute('data-ready', true);
    this.#resize = new ResizeObserver(() => this.#placeIndicators(false));
    this.#resize.observe(this);

    // A shopper may have picked something before this script arrived.
    const initial = Number(this.getAttribute('variant-id'));
    if (this.#current?.id !== initial) this.#apply({ source: 'init' });
  }

  disconnectedCallback() {
    this.removeEventListener('change', this.#onChange);
    this.removeEventListener('pointerdown', this.#onPointer, { capture: true });
    this.removeEventListener('keydown', this.#onKey, { capture: true });
    this.#resize?.disconnect();
  }

  /* ------------------------------------------------------------- API */

  /** Values of the checked radios, in option order. */
  get selectedOptions() {
    return this.options.map((fieldset) => fieldset.querySelector('input:checked')?.value ?? null);
  }

  /** The variant for the current selection, or null if it doesn't exist. */
  get variant() {
    return this.#current;
  }

  get variants() {
    return this.#variants;
  }

  /** Select by option name or position: select({ Colour: 'Olive', Size: 'M' }) or select(['Olive', 'M']). */
  select(values, { source = 'api' } = {}) {
    const list = Array.isArray(values)
      ? values
      : this.options.map((fieldset, i) => values[fieldset.dataset.name] ?? this.selectedOptions[i]);
    list.forEach((value, i) => {
      const input = [...this.options[i].querySelectorAll('input')].find((x) => x.value === value);
      if (input) input.checked = true;
    });
    this.#apply({ source });
  }

  /* -------------------------------------------------------- internals */

  #onPointer = () => (this.#source = 'pointer');
  #onKey = () => (this.#source = 'keyboard');

  #onChange = (event) => {
    if (!event.target.matches('.ec-vp__option input')) return;
    this.#apply({ source: this.#source });
  };

  #match(selected) {
    return this.#variants.find((v) => v.options.every((o, i) => o === selected[i])) || null;
  }

  #apply({ source }) {
    const previous = this.#current;
    const selected = this.selectedOptions;
    const variant = this.#match(selected);
    this.#current = variant;
    const animate = source !== 'keyboard' && source !== 'init';

    this.#updateValueStates(selected);
    this.#placeIndicators(animate);
    this.#updateChosen(selected, animate);
    this.#updateStock(variant, animate);
    if (variant) this.setAttribute('variant-id', variant.id);
    else this.removeAttribute('variant-id');

    if (variant?.id !== previous?.id) {
      this.#updatePrice(variant);
      if (this.hasAttribute('swap-image') && variant?.media) this.#swapImage(variant.media, animate);
      if (this.hasAttribute('update-url') && variant) {
        const url = new URL(location.href);
        url.searchParams.set('variant', variant.id);
        history.replaceState(history.state, '', url);
      }
    }

    if (!variant) announce(this.dataset.labelUnavailableLong || 'This combination is unavailable.');
    else if (!variant.available) announce(`${variant.title}. ${this.dataset.labelSoldOutLong || 'Sold out.'}`);

    emit(this, 'ec:variant:change', { variant, previous, selectedOptions: selected, source });
  }

  /** Each value shows what you'd get by picking it with the other options as they are. */
  #updateValueStates(selected) {
    this.options.forEach((fieldset, index) => {
      for (const label of fieldset.querySelectorAll('.ec-vp__value')) {
        const value = label.querySelector('input').value;
        const wanted = selected.map((s, i) => (i === index ? value : s));
        const v = this.#match(wanted);
        const state = !v ? 'unavailable' : v.available ? 'available' : 'sold-out';
        if (label.dataset.state === state) continue;
        label.dataset.state = state;
        const status = label.querySelector('.ec-vp__status');
        if (status) {
          status.textContent =
            state === 'sold-out' ? this.dataset.labelSoldOut || ', sold out' : state === 'unavailable' ? this.dataset.labelUnavailable || ', unavailable' : '';
        }
      }
    });
  }

  /** One ring per option travels to the checked value. */
  #placeIndicators(animate) {
    for (const fieldset of this.options) {
      const indicator = fieldset.querySelector('.ec-vp__indicator');
      const label = fieldset.querySelector('input:checked')?.closest('.ec-vp__value');
      if (!indicator) continue;
      if (!label) {
        indicator.style.opacity = '0';
        continue;
      }
      const to = { x: label.offsetLeft, y: label.offsetTop, w: label.offsetWidth, h: label.offsetHeight };
      const travel = animate && !motion.reduced(this) && indicator.style.opacity === '1';
      // Where the ring is right now, which may be part-way through a journey
      const from = travel ? this.#where(indicator) : null;
      indicator.style.width = `${to.w}px`;
      indicator.style.height = `${to.h}px`;
      indicator.style.transform = `translate(${to.x}px, ${to.y}px)`;
      indicator.style.opacity = '1';
      if (from) this.#stretch(indicator, from, to, label);
    }
  }

  #where(indicator) {
    const style = getComputedStyle(indicator);
    const at = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform);
    return { x: at.m41, y: at.m42, w: parseFloat(style.width), h: parseFloat(style.height) };
  }

  /**
   * The signature: the ring is elastic. Its leading edge reaches the new
   * value first, so for a moment it is stretched between the old choice and
   * the new one; then the trailing edge snaps in after it. What it lands on
   * dips and springs back, as if the ring had weight.
   */
  #stretch(indicator, from, to, label) {
    indicator.getAnimations().forEach((a) => a.cancel());
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1 && Math.abs(to.w - from.w) < 1) return;
    const frame = (r) => ({ transform: `translate(${r.x}px, ${r.y}px)`, width: `${r.w}px`, height: `${r.h}px` });
    const duration = motion.duration(this, Math.min(440, Math.max(280, 240 + distance * 0.5)));
    const settle = motion.easing(this, 'out');
    const ARRIVE = 0.42; // the leading edge is there by this point
    const TRAIL = 0.28; // and the trailing edge has only come this far

    let frames = [{ ...frame(from), easing: settle }, frame(to)];
    if (Math.abs(dy) < 1 && Math.abs(dx) >= 1) {
      const fromEnd = from.x + from.w;
      const toEnd = to.x + to.w;
      const start = dx > 0 ? from.x + dx * TRAIL : to.x;
      const end = dx > 0 ? toEnd : fromEnd + (toEnd - fromEnd) * TRAIL;
      const stretched = { x: start, y: to.y, w: end - start, h: to.h };
      frames = [
        { ...frame(from), easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' },
        { ...frame(stretched), offset: ARRIVE, easing: settle },
        frame(to),
      ];
    }
    indicator.animate(frames, { duration });

    const inside = label.querySelector('.ec-vp__swatch, .ec-vp__text');
    if (!inside) return;
    inside.getAnimations().forEach((a) => a.cancel());
    const dip = inside.classList.contains('ec-vp__swatch') ? 0.8 : 0.94;
    inside.animate(
      [
        { scale: 1, easing: 'ease-out' },
        { scale: dip, offset: ARRIVE * 0.8, easing: motion.easing(this, 'spring') },
        { scale: 1 },
      ],
      { duration: duration * 1.2 }
    );
  }

  #updateChosen(selected, animate) {
    this.options.forEach((fieldset, i) => {
      const holder = fieldset.querySelector('.ec-vp__chosen');
      const current = holder?.querySelector('.ec-vp__chosen-text:not([data-leaving])');
      if (!current || current.textContent === selected[i]) return;
      if (!animate) {
        current.textContent = selected[i];
        return;
      }
      const next = current.cloneNode();
      next.textContent = selected[i];
      current.dataset.leaving = '';
      holder.append(next);
      swap(current, next).then(() => current.remove());
    });
  }

  /** Low stock sits at the end of the last option's label row: it describes
   *  the choice just made, and that row already exists, so nothing moves. */
  #updateStock(variant, animate) {
    const holder = this.querySelector('.ec-vp__stock');
    if (!holder) return;
    const threshold = Number(this.getAttribute('low-stock-threshold')) || 0;
    const tracked = variant?.inventory_management === 'shopify' && variant?.inventory_policy === 'deny';
    const low = tracked && variant.available && variant.inventory_quantity > 0 && variant.inventory_quantity <= threshold;
    const text = low ? (this.dataset.labelLowStock || 'Only [count] left').replace('[count]', variant.inventory_quantity) : '';

    const current = holder.querySelector('.ec-status:not([data-leaving])');
    if ((current?.textContent ?? '') === text) return;
    let next = null;
    if (text) {
      next = document.createElement('span');
      next.className = 'ec-status';
      next.dataset.tone = 'warning';
      next.textContent = text;
      holder.append(next);
      announce(text);
    }
    if (!current) {
      if (next && animate) swap(null, next);
      return;
    }
    current.dataset.leaving = '';
    if (animate) swap(current, next).then(() => current.remove());
    else current.remove();
  }

  #updatePrice(variant) {
    if (!variant) return;
    for (const el of this.#scope.querySelectorAll?.('[data-ec-price]') || []) roll(el, variant.price_formatted);
    for (const el of this.#scope.querySelectorAll?.('[data-ec-compare-price]') || []) {
      const on = variant.compare_at_price > variant.price;
      el.hidden = !on;
      if (on) roll(el, variant.compare_at_formatted);
    }
  }

  /** Crossfades the image in the nearest [data-ec-media] container. */
  #swapImage(media, animate) {
    const frame = this.#scope.querySelector?.('[data-ec-media]');
    const current = frame?.querySelector('img:not([data-leaving])');
    if (!frame || !current) return;
    // Whatever was still loading for an earlier pick is no longer wanted
    this.#nextImage = null;
    if (current.getAttribute('src') === media.src) return;

    const next = current.cloneNode();
    next.src = media.src;
    next.alt = media.alt || '';
    next.removeAttribute('srcset');
    this.#nextImage = next;
    const reveal = () => {
      if (this.#nextImage !== next) return;
      this.#nextImage = null;
      current.dataset.leaving = '';
      frame.append(next);
      if (!animate || motion.reduced(this)) {
        current.remove();
        return;
      }
      // The new image settles in from a hair larger; the old one just fades.
      motion.animate(next, [{ opacity: 0, transform: 'scale(1.015)' }, { opacity: 1, transform: 'scale(1)' }], {
        duration: 'dur-panel',
        easing: 'out',
      });
      motion
        .animate(current, [{ opacity: 1 }, { opacity: 0 }], { duration: 'dur-panel', easing: 'in-out', fill: 'forwards' })
        .finished.then(() => current.remove(), () => current.remove());
    };
    // Wait for the new image so the crossfade never shows a blank frame.
    next.decode ? next.decode().then(reveal, reveal) : reveal();
  }
}

define('ec-variant-picker', EcVariantPicker);
export default EcVariantPicker;
