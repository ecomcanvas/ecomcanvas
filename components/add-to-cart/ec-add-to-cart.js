import { cart, emit, define, motion, announce, roll, swap, nudge, note, formatMoney } from './ec-core.js';

const STATES = ['idle', 'loading', 'success', 'error', 'sold-out', 'unavailable'];
const BLOCKED = new Set(['loading', 'sold-out', 'unavailable']);

// Spinner only shows if the request is slower than this, so fast adds go
// straight to success with no flicker. Once shown, it stays long enough to read.
const SPINNER_DELAY = 150;
const SPINNER_MIN = 450;

class EcAddToCart extends HTMLElement {
  static observedAttributes = ['state'];

  #ready = false;
  #holdTimer = 0;
  #request = 0;
  #scope = null;
  #frame = 0;
  #pointer = null;
  // Where the last press landed, in the button's own pixels; null for a key press.

  connectedCallback() {
    this.form = this.querySelector('form');
    this.button = this.querySelector('.ec-atc__button');
    this.idInput = this.form?.querySelector('input[name="id"]');
    this.price = this.querySelector('.ec-atc__price');
    this.message = this.querySelector('.ec-note');
    if (!this.form || !this.button) return;

    this.form.addEventListener('submit', this.#onSubmit);
    this.button.addEventListener('pointermove', this.#onMove);
    this.button.addEventListener('pointerleave', this.#onLeave);
    this.#scope = this.scope;
    this.#scope.addEventListener('ec:variant:change', this.#onVariantChange);
    this.#scope.addEventListener('ec:selling-plan:change', this.#onSellingPlan);
    this.#syncAria(this.state);
    this.#ready = true;
  }

  disconnectedCallback() {
    this.form?.removeEventListener('submit', this.#onSubmit);
    this.#scope?.removeEventListener('ec:variant:change', this.#onVariantChange);
    this.#scope?.removeEventListener('ec:selling-plan:change', this.#onSellingPlan);
    clearTimeout(this.#holdTimer);
    cancelAnimationFrame(this.#frame);
    this.button?.removeEventListener('pointermove', this.#onMove);
    this.button?.removeEventListener('pointerleave', this.#onLeave);
    this.#ready = false;
  }

  attributeChangedCallback(name, from, to) {
    if (!this.#ready || from === to) return;
    this.#syncAria(to);
    this.#morph(from, to);
  }

  /* ------------------------------------------------------------- API */

  get state() {
    const s = this.getAttribute('state');
    return STATES.includes(s) ? s : 'idle';
  }
  set state(value) {
    this.setAttribute('state', value);
  }

  get variantId() {
    return this.getAttribute('variant-id');
  }

  /** Where this button listens for variant and quantity changes. */
  get scope() {
    return this.closest('[data-ec-scope]') || this.closest('.shopify-section') || document;
  }

  async add() {
    // aria-busy covers the first 150ms of a request, before the loading face
    // shows: a double click there would otherwise add the item twice.
    if (BLOCKED.has(this.state) || this.button.hasAttribute('aria-busy')) return;
    clearTimeout(this.#holdTimer);
    this.#hideMessage();

    const id = ++this.#request;
    const items = [this.#readItem()];
    const startEvent = emit(this, 'ec:add:start', { items });
    if (startEvent.defaultPrevented) return;

    let spinnerShownAt = 0;
    const spinnerTimer = setTimeout(() => {
      spinnerShownAt = performance.now();
      this.state = 'loading';
    }, SPINNER_DELAY);
    this.button.setAttribute('aria-busy', 'true');

    try {
      const sections = [...document.querySelectorAll('[data-ec-cart-section]')].map((el) => el.dataset.ecCartSection);
      const result = await cart.for(this).add(items, { sections, source: 'add-to-cart' });
      await this.#settle(spinnerTimer, spinnerShownAt);
      if (id !== this.#request) return;

      this.state = 'success';
      const title = this.dataset.productTitle || '';
      announce(title ? `${title} added to your cart.` : 'Added to your cart.');
      emit(this, 'ec:add:success', { ...result, items });
      this.#afterAdd();
      this.#holdTimer = setTimeout(() => this.reset(), this.#successHold);
    } catch (error) {
      await this.#settle(spinnerTimer, spinnerShownAt);
      if (id !== this.#request) return;

      if (error.code === 'sold_out') this.dataset.available = 'false';
      this.state = error.code === 'sold_out' ? 'sold-out' : 'error';
      this.#showMessage(error.message);
      announce(error.message, { assertive: true });
      emit(this, 'ec:add:error', { error, items });
    } finally {
      this.button.removeAttribute('aria-busy');
    }
  }

  /** Back to the resting state for the current variant. */
  reset() {
    clearTimeout(this.#holdTimer);
    this.#hideMessage();
    this.state = this.#restingState();
  }

  /* -------------------------------------------------------- internals */

  #onSubmit = (event) => {
    event.preventDefault();
    this.add();
  };

  #onVariantChange = (event) => {
    const variant = event.detail?.variant;
    this.#hideMessage();

    if (!variant) {
      this.toggleAttribute('data-exists', false);
      if (this.state !== 'success' && this.state !== 'loading') this.state = 'unavailable';
      return;
    }

    this.setAttribute('variant-id', variant.id);
    if (this.idInput) this.idInput.value = variant.id;
    this.dataset.available = String(!!variant.available);
    this.toggleAttribute('data-exists', true);

    if (this.price) {
      const text = variant.price_formatted || formatMoney(variant.price);
      roll(this.price, text);
    }
    // A success state finishes its hold before switching; anything else switches now.
    if (this.state !== 'success' && this.state !== 'loading') this.state = this.#restingState();
  };

  #restingState() {
    if (!this.hasAttribute('data-exists')) return 'unavailable';
    return this.dataset.available === 'false' ? 'sold-out' : 'idle';
  }

  get #successHold() {
    return Number(this.getAttribute('success-hold')) || 1400;
  }

  async #settle(spinnerTimer, shownAt) {
    // Wait out the minimum spinner time so the loading face never flashes.
    clearTimeout(spinnerTimer);
    if (shownAt) {
      const visible = performance.now() - shownAt;
      if (visible < SPINNER_MIN) await new Promise((r) => setTimeout(r, SPINNER_MIN - visible));
    }
  }

  /** EC Subscription: show the plan's price, or the variant's again. */
  #onSellingPlan = (event) => {
    const { plan, variant } = event.detail || {};
    // "Subscribe" while a plan is chosen, when the block sets that label.
    const label = this.querySelector('[data-face="idle"] .ec-atc__label');
    const word = plan ? this.dataset.labelSubscribe : this.dataset.labelAdd;
    if (label && word && label.textContent !== word) {
      label.textContent = word;
      if (!motion.reduced(this)) {
        motion.animate(label, [{ opacity: 0, transform: 'translateY(0.35em)', filter: 'blur(2px)' }, { opacity: 1, transform: 'none', filter: 'blur(0px)' }], { duration: 'dur-enter', easing: 'out' });
      }
    }
    if (!this.price) return;
    const text = plan?.price_formatted || variant?.price_formatted;
    if (text) roll(this.price, text, { direction: plan ? -1 : 1 });
  };

  #readItem() {
    const data = new FormData(this.form);
    const item = { id: Number(data.get('id') || this.variantId), quantity: 1 };
    let quantity = data.get('quantity');
    if (quantity == null) {
      const scope = this.scope;
      const outside = scope.querySelector?.('ec-quantity-stepper') || scope.querySelector?.('input[name="quantity"]');
      quantity = outside?.value;
    }
    item.quantity = Math.max(1, parseInt(quantity, 10) || 1);
    if (data.get('selling_plan')) item.selling_plan = Number(data.get('selling_plan'));
    const properties = {};
    for (const [key, value] of data) {
      const match = key.match(/^properties\[(.+)\]$/);
      // An untouched file field arrives as an empty File: not a value.
      if (match && value !== '' && !(value instanceof File && !value.size)) properties[match[1]] = value;
    }
    if (Object.keys(properties).length) item.properties = properties;
    return item;
  }

  #afterAdd() {
    const mode = this.getAttribute('after-add') || 'drawer';
    if (mode === 'cart-page') {
      const url = window.Shopify?.routes?.root ? `${window.Shopify.routes.root}cart` : '/cart';
      setTimeout(() => location.assign(url), 500);
    }
    // 'drawer' is handled by <ec-cart-drawer>, which listens for ec:add:success.
    // Without a drawer on the page this behaves like 'stay'.
  }

  #syncAria(state) {
    if (BLOCKED.has(state)) this.button.setAttribute('aria-disabled', 'true');
    else this.button.removeAttribute('aria-disabled');
    for (const face of this.querySelectorAll('[data-face]')) {
      if (face.dataset.face === state) face.removeAttribute('aria-hidden');
      else face.setAttribute('aria-hidden', 'true');
    }
  }

  /* ---------------------------------------------------------- motion */

  #face(state) {
    return this.querySelector(`[data-face="${state}"]`);
  }

  // The light under the pointer. A mouse only: a finger has no hover.
  #onMove = (event) => {
    if (event.pointerType !== 'mouse' || motion.reduced(this)) return;
    this.#pointer = event;
    if (this.#frame) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      const box = this.button.getBoundingClientRect();
      this.button.style.setProperty('--_gx', `${Math.round(this.#pointer.clientX - box.left)}px`);
      this.button.style.setProperty('--_gy', `${Math.round(this.#pointer.clientY - box.top)}px`);
      this.toggleAttribute('data-lit', true);
    });
  };

  #onLeave = () => {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.removeAttribute('data-lit');
  };

  #morph(from, to) {
    swap(this.#face(from), this.#face(to));
    if (to === 'success') this.#drawCheck();
    else if (to === 'error') nudge(this.querySelector('.ec-atc__faces'));
  }

  #drawCheck() {
    const path = this.querySelector('.ec-atc__check path');
    if (!path) return;
    motion.animate(path, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      duration: 'dur-enter',
      easing: 'out',
      delay: 90,
      fill: 'backwards',
    });
  }

  #showMessage(text) {
    note(this.message, text, { tone: 'error' });
  }

  #hideMessage() {
    note(this.message, '');
  }
}

define('ec-add-to-cart', EcAddToCart);
export default EcAddToCart;
