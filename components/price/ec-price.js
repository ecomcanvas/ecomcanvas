import { define, emit, motion, roll } from './ec-core.js';

/**
 * <ec-price>
 * Follows ec:variant:change in its section. The price rolls; the compare-at
 * price and savings badge slide in beside it when a variant is on sale and
 * out when it isn't. Everything sits after the price on one row, so the price
 * itself never moves.
 */
class EcPrice extends HTMLElement {
  #scope = null;
  #shown = false;

  connectedCallback() {
    this.#shown = this.hasAttribute('data-on-sale');
    this.#scope = this.closest('[data-ec-scope]') || this.closest('.shopify-section') || document;
    this.#scope.addEventListener('ec:variant:change', this.#onVariant);
    this.#scope.addEventListener('ec:selling-plan:change', this.#onSellingPlan);
  }

  disconnectedCallback() {
    this.#scope?.removeEventListener('ec:variant:change', this.#onVariant);
    this.#scope?.removeEventListener('ec:selling-plan:change', this.#onSellingPlan);
  }

  /** Show a variant's prices. Takes the variant JSON the picker emits. */
  update(variant) {
    if (!variant) return;
    const now = this.querySelector('.ec-price__now');
    const previous = Number(now.dataset.cents || 0);
    roll(now, variant.price_formatted, { direction: previous && variant.price < previous ? -1 : 1 });
    now.dataset.cents = variant.price;

    const onSale = variant.compare_at_price > variant.price;
    const sale = this.querySelector('.ec-price__sale');
    const label = this.querySelector('[data-ec-price-label]');
    if (onSale) {
      this.querySelector('.ec-price__was').textContent = variant.compare_at_formatted;
      const badge = this.querySelector('.ec-price__save');
      if (badge) {
        const text = this.#saveText(variant);
        if (!this.#shown) badge.textContent = text;
        else roll(badge, text);
      }
    }
    if (label) label.textContent = onSale ? this.dataset.labelSale || 'Sale price' : this.dataset.labelRegular || 'Regular price';
    this.toggleAttribute('data-on-sale', onSale);
    this.#toggle(sale, onSale);
    emit(this, 'ec:price:change', { variant, onSale });

    const terms = this.querySelector('.ec-price__terms input[name="id"]');
    if (terms && terms.value !== String(variant.id)) {
      // Shopify's <shopify-payment-terms> listens to its form's id input.
      terms.value = variant.id;
      terms.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  #saveText(variant) {
    const diff = variant.compare_at_price - variant.price;
    const template = this.dataset.labelSave || 'Save [amount]';
    let amount;
    if (this.dataset.savings === 'amount') {
      // Same formatting as the price, without trailing zeros.
      amount = this.#money(diff, variant.price_formatted);
    } else {
      amount = `${Math.floor((diff * 100) / variant.compare_at_price)}%`;
    }
    return template.replace('[amount]', amount);
  }

  /** Formats cents like an example string from Shopify ("£88.00"). */
  #money(cents, example) {
    const whole = cents % 100 === 0;
    const number = (cents / 100).toFixed(whole ? 0 : 2);
    const usesComma = /\d,\d{2}(?!\d)/.test(example);
    return example.replace(/[\d.,\s ]*\d/, usesComma ? number.replace('.', ',') : number);
  }

  /** In: rises from the baseline and fades in. Out: fades, quicker. */
  #toggle(el, show) {
    if (show === this.#shown) return;
    this.#shown = show;
    el.getAnimations().forEach((a) => a.cancel());
    if (show) {
      el.hidden = false;
      if (!motion.reduced(this)) {
        motion.animate(el, [{ opacity: 0, transform: 'translateY(0.35em)' }, { opacity: 1, transform: 'none' }], { duration: 'dur-enter', easing: 'out' });
      }
      return;
    }
    if (motion.reduced(this)) {
      el.hidden = true;
      return;
    }
    const out = motion.animate(el, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-0.2em)' }], { duration: 'dur-exit', easing: 'in', fill: 'forwards' });
    out.finished
      .then(() => {
        el.hidden = true;
        out.cancel();
      })
      .catch(() => {});
  }

  #onVariant = (event) => this.update(event.detail?.variant);

  /**
   * EC Subscription: a plan's price shows as the price, with the one-time
   * price struck through and the saving in the badge, just like a sale.
   */
  #onSellingPlan = (event) => {
    const { plan, variant } = event.detail || {};
    if (!variant) return;
    if (!plan) return this.update(variant);
    this.update({
      ...variant,
      price: plan.price,
      price_formatted: plan.price_formatted,
      compare_at_price: plan.compare_at_price || variant.price,
      compare_at_formatted: plan.compare_at_formatted || variant.price_formatted,
    });
  };
}

define('ec-price', EcPrice);
export default EcPrice;
