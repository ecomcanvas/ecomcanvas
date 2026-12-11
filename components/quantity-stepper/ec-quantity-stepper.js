import { emit, define, announce, roll, nudge, note } from './ec-core.js';

// Press and hold: one step at once, then repeats after HOLD_DELAY, getting
// faster each step until REPEAT_MIN.
const HOLD_DELAY = 400;
const REPEAT_START = 150;
const REPEAT_MIN = 45;
const ACCELERATION = 0.86;

/**
 * <ec-quantity-stepper>
 * The native number input inside is the source of truth: it submits with the
 * form, accepts typing, and works before this script loads. The rolling digits
 * are a decorative layer over it, hidden while the input has focus.
 */
class EcQuantityStepper extends HTMLElement {
  static observedAttributes = ['min', 'max', 'step', 'disabled', 'pending'];

  #ready = false;
  #scope = null;
  #holdTimer = 0;
  #holdInterval = REPEAT_START;
  #dispatching = false;

  connectedCallback() {
    this.input = this.querySelector('.ec-qty__input');
    this.display = this.querySelector('.ec-qty__display');
    this.decrease = this.querySelector('[data-step="-1"]');
    this.increase = this.querySelector('[data-step="1"]');
    this.noteEl = this.querySelector('.ec-note');
    if (!this.input || !this.decrease || !this.increase) return;

    for (const button of [this.decrease, this.increase]) {
      button.addEventListener('pointerdown', this.#onPointerDown);
      button.addEventListener('click', this.#onClick);
      button.addEventListener('contextmenu', this.#onContextMenu);
    }
    this.input.addEventListener('keydown', this.#onKeyDown);
    this.input.addEventListener('change', this.#onTyped);
    this.#scope = this.closest('[data-ec-scope]') || this.closest('.shopify-section') || document;
    this.#scope.addEventListener('ec:variant:change', this.#onVariantChange);

    // attributeChangedCallback skips this before the element is ready.
    this.input.disabled = this.disabled;
    this.display.textContent = this.input.value;
    this.#syncButtons();
    this.#ready = true;
  }

  disconnectedCallback() {
    this.#stopHold();
    for (const button of [this.decrease, this.increase]) {
      button?.removeEventListener('pointerdown', this.#onPointerDown);
      button?.removeEventListener('click', this.#onClick);
      button?.removeEventListener('contextmenu', this.#onContextMenu);
    }
    this.input?.removeEventListener('keydown', this.#onKeyDown);
    this.input?.removeEventListener('change', this.#onTyped);
    this.#scope?.removeEventListener('ec:variant:change', this.#onVariantChange);
    this.#ready = false;
  }

  attributeChangedCallback(name) {
    if (!this.#ready) return;
    if (name === 'disabled') this.input.disabled = this.disabled;
    if (name === 'min' || name === 'max' || name === 'step') this.#set(this.value, { source: 'limits', quiet: true });
    this.#syncButtons();
  }

  /* ------------------------------------------------------------- API */

  get value() {
    return Number(this.input?.value) || this.min;
  }
  set value(next) {
    this.#set(Number(next), { source: 'api' });
  }
  get min() {
    return numberAttr(this, 'min', 1);
  }
  get max() {
    return numberAttr(this, 'max', Infinity);
  }
  get step() {
    return Math.max(1, numberAttr(this, 'step', 1));
  }
  get disabled() {
    return this.hasAttribute('disabled');
  }
  get pending() {
    return this.hasAttribute('pending');
  }

  /** Same names as HTMLInputElement. Returns false when a limit stopped it. */
  stepUp(source = 'api') {
    return this.#stepBy(1, source);
  }
  stepDown(source = 'api') {
    return this.#stepBy(-1, source);
  }

  /* -------------------------------------------------------- internals */

  get #locked() {
    return this.disabled || this.pending;
  }

  #stepBy(direction, source, { count = 1 } = {}) {
    if (this.#locked) return false;
    const target = this.value + direction * this.step * count;
    if (target > this.max || target < this.min) {
      // Big jumps (PageUp/PageDown) land on the limit; single steps push back.
      if (count > 1) return this.#set(direction > 0 ? this.max : this.min, { source });
      this.#limit(direction);
      return false;
    }
    if (direction < 0) note(this.noteEl, '');
    return this.#set(target, { source });
  }

  #set(next, { source, quiet = false } = {}) {
    const clamped = this.#clamp(next);
    const previous = Number(this.input.value);
    this.input.value = String(clamped);

    // Keyboard and typing change the value without motion: the input itself
    // is showing the number while it has focus.
    if (source === 'keyboard' || source === 'typed') this.display.textContent = String(clamped);
    else roll(this.display, String(clamped));

    this.#syncButtons();
    if (clamped === previous) return false;
    if (clamped < this.max) note(this.noteEl, '');
    if (!quiet) {
      this.#dispatching = true;
      this.input.dispatchEvent(new Event('input', { bubbles: true }));
      this.input.dispatchEvent(new Event('change', { bubbles: true }));
      this.#dispatching = false;
    }
    emit(this, 'ec:quantity:change', { value: clamped, previous, source });
    return true;
  }

  #clamp(n) {
    if (!Number.isFinite(n)) n = this.min;
    const snapped = this.min + Math.round((n - this.min) / this.step) * this.step;
    return Math.min(this.max, Math.max(this.min, snapped));
  }

  #limit(direction) {
    this.#stopHold();
    nudge(this.querySelector('.ec-qty__field'));
    if (direction > 0 && Number.isFinite(this.max)) {
      const text = this.#maxText();
      // Running out of stock is a warning; a store's per-order rule is just information.
      note(this.noteEl, text, { tone: this.dataset.maxReason === 'stock' ? 'warning' : undefined });
      announce(text);
    } else if (direction < 0) {
      announce(this.dataset.labelMin?.replace('[count]', this.min) || `Minimum ${this.min}`);
    }
  }

  #maxText() {
    const template =
      this.dataset.maxReason === 'stock'
        ? this.dataset.labelMaxStock || 'Only [count] left'
        : this.dataset.labelMaxRule || 'Max [count] per order';
    return template.replace('[count]', this.max);
  }

  #syncButtons() {
    const lockDown = this.#locked || this.value <= this.min;
    const lockUp = this.#locked || this.value >= this.max;
    // aria-disabled, not disabled: the button stays focusable and a press at
    // the limit can still explain itself.
    this.decrease.setAttribute('aria-disabled', String(lockDown));
    this.increase.setAttribute('aria-disabled', String(lockUp));
    this.toggleAttribute('data-at-min', this.value <= this.min);
    this.toggleAttribute('data-at-max', this.value >= this.max);
  }

  /* ----------------------------------------------------------- input */

  #onPointerDown = (event) => {
    if (event.button !== 0 || this.#locked) return;
    const direction = Number(event.currentTarget.dataset.step);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic or already-released pointers can't be captured; pointerup still ends the hold.
    }
    const stop = () => this.#stopHold();
    event.currentTarget.addEventListener('pointerup', stop, { once: true });
    event.currentTarget.addEventListener('pointercancel', stop, { once: true });
    event.currentTarget.addEventListener('lostpointercapture', stop, { once: true });

    if (!this.#stepBy(direction, 'pointer')) return;
    this.#holdInterval = REPEAT_START;
    const repeat = () => {
      if (!this.#stepBy(direction, 'hold')) return;
      this.#holdInterval = Math.max(REPEAT_MIN, this.#holdInterval * ACCELERATION);
      this.#holdTimer = setTimeout(repeat, this.#holdInterval);
    };
    this.#holdTimer = setTimeout(repeat, HOLD_DELAY);
  };

  // Pointer presses are handled on pointerdown; this catches Enter/Space.
  #onClick = (event) => {
    if (event.detail !== 0) return;
    this.#stepBy(Number(event.currentTarget.dataset.step), 'button-key');
  };

  // A long press would otherwise open the context menu mid-hold.
  #onContextMenu = (event) => event.preventDefault();

  #stopHold() {
    clearTimeout(this.#holdTimer);
    this.#holdTimer = 0;
  }

  #onKeyDown = (event) => {
    const keys = {
      ArrowUp: () => this.#stepBy(1, 'keyboard'),
      ArrowDown: () => this.#stepBy(-1, 'keyboard'),
      PageUp: () => this.#stepBy(1, 'keyboard', { count: 10 }),
      PageDown: () => this.#stepBy(-1, 'keyboard', { count: 10 }),
      Home: () => this.#set(this.min, { source: 'keyboard' }),
      End: () => Number.isFinite(this.max) && this.#set(this.max, { source: 'keyboard' }),
    };
    if (!keys[event.key]) return;
    event.preventDefault();
    keys[event.key]();
  };

  #onTyped = (event) => {
    if (this.#dispatching) return; // our own change event, already handled
    const typed = Number(this.input.value);
    this.input.value = String(this.#clamp(typed));
    if (typed > this.max) this.#limit(1);
    this.#set(Number(this.input.value), { source: 'typed', quiet: true });
    emit(this, 'ec:quantity:change', { value: this.value, previous: typed, source: 'typed' });
  };

  #onVariantChange = (event) => {
    const variant = event.detail?.variant;
    if (!variant) return;
    const { max, reason } = maxFor(variant);
    if (Number.isFinite(max)) {
      this.setAttribute('max', max);
      this.dataset.maxReason = reason;
    } else {
      this.removeAttribute('max');
    }
    if (variant.quantity_rule?.min) this.setAttribute('min', variant.quantity_rule.min);
    if (variant.quantity_rule?.increment) this.setAttribute('step', variant.quantity_rule.increment);
    note(this.noteEl, '');
  };
}

/** The most this variant allows: its quantity rule, or its stock if lower and tracked. */
export function maxFor(variant) {
  let max = variant.quantity_rule?.max ?? Infinity;
  let reason = 'rule';
  const tracked = variant.inventory_management === 'shopify' && variant.inventory_policy === 'deny';
  if (tracked && variant.inventory_quantity > 0 && variant.inventory_quantity < max) {
    max = variant.inventory_quantity;
    reason = 'stock';
  }
  return { max, reason };
}

function numberAttr(el, name, fallback) {
  const raw = el.getAttribute(name);
  const n = raw === null || raw === '' ? NaN : Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

define('ec-quantity-stepper', EcQuantityStepper);
export default EcQuantityStepper;
