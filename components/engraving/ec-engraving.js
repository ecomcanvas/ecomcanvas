import { define, emit, note, nudge, announce } from './ec-core.js';

/**
 * <ec-engraving>
 * Typing shows the words on the product image at once, in the chosen
 * lettering. The text and lettering travel with EC Add to cart as line item
 * properties; with no text, the lettering isn't sent either. A required
 * engraving stops the add until it's filled in.
 */
class EcEngraving extends HTMLElement {
  #scope = null;

  connectedCallback() {
    this.#scope = this.closest('[data-ec-scope]') || this.closest('.shopify-section') || document;
    this.input = this.querySelector('.ec-en__input');
    // getAttribute, not form.id: the form has a field named "id".
    const formId = this.#scope.querySelector?.('ec-add-to-cart form')?.getAttribute('id');
    for (const control of this.querySelectorAll('input')) {
      if (formId && !control.getAttribute('form')) control.setAttribute('form', formId);
    }
    this.addEventListener('input', this.#render);
    this.addEventListener('change', this.#render);
    this.#scope.addEventListener('ec:add:start', this.#onAdd);
    this.#render();
  }

  disconnectedCallback() {
    this.#scope?.removeEventListener('ec:add:start', this.#onAdd);
  }

  /** The text to engrave. */
  get value() {
    return this.input?.value.trim() || '';
  }

  /** The chosen lettering: serif, sans or script. */
  get lettering() {
    return this.querySelector('.ec-en__pill input:checked')?.dataset.style || this.querySelector('[data-ec-en-text]')?.dataset.style || 'serif';
  }

  #render = (event) => {
    // "Capitals only" is drawn by CSS, but the order line takes the value as
    // typed, so the value itself is made capitals too.
    if (event?.type === 'input' && event.target === this.input && !event.isComposing && this.hasAttribute('data-uppercase')) {
      const upper = this.input.value.toUpperCase();
      if (upper !== this.input.value) {
        const { selectionStart, selectionEnd } = this.input;
        this.input.value = upper;
        this.input.setSelectionRange(selectionStart, selectionEnd);
      }
    }
    const text = this.querySelector('[data-ec-en-text]');
    const value = this.input.value;
    if (text) {
      text.textContent = value || text.dataset.placeholder;
      text.toggleAttribute('data-empty', !value);
      text.dataset.style = this.lettering;
    }
    const counter = this.querySelector('[data-ec-en-count]');
    if (counter) {
      const left = this.input.maxLength - value.length;
      counter.textContent = this.dataset.labelLeft.replace('[count]', left);
      counter.toggleAttribute('data-low', left <= 2);
    }
    this.toggleAttribute('data-filled', Boolean(this.value));
    if (this.input.hasAttribute('aria-invalid') && this.value) {
      this.input.removeAttribute('aria-invalid');
      note(this.querySelector('.ec-note'), '');
    }
    emit(this, 'ec:engraving:change', { value: this.value, lettering: this.lettering });
  };

  #onAdd = (event) => {
    if (event.target.localName !== 'ec-add-to-cart') return;
    if (this.input.required && !this.value) {
      event.preventDefault();
      const message = `Please enter your ${this.querySelector('.ec-en__label span').textContent.toLowerCase()}.`;
      this.input.setAttribute('aria-invalid', 'true');
      note(this.querySelector('.ec-note'), message, { tone: 'error' });
      this.input.focus({ preventScroll: true });
      nudge(event.target.querySelector('button[type="submit"]'));
      announce(message, { assertive: true });
      return;
    }
    // Without text there's nothing to letter: leave that property off the line.
    const items = event.detail?.items;
    if (!this.value && items?.[0]?.properties) {
      for (const key of Object.keys(items[0].properties)) {
        if (this.querySelector(`.ec-en__pill input[name="properties[${CSS.escape(key)}]"]`)) delete items[0].properties[key];
      }
    }
  };
}

define('ec-engraving', EcEngraving);
export default EcEngraving;
