import { define, emit, note, nudge, announce } from './ec-core.js';
import './ec-date-picker.js';

/**
 * <ec-product-options>
 * The fields are ordinary form controls named properties[…]; this joins them
 * to EC Add to cart's form so they travel with the add, counts characters
 * down, and stops the add (ec:add:start) when a required field is empty.
 * Each empty field says so under itself, and one line under the button names
 * them all: the button is where the shopper is looking, and on a phone the
 * fields may be off the top of the screen.
 */
class EcProductOptions extends HTMLElement {
  #scope = null;
  // What this put under the button, so it never clears a message that isn't its own.
  #said = '';

  connectedCallback() {
    this.#scope = this.closest('[data-ec-scope]') || this.closest('.shopify-section') || document;
    const form = this.#scope.querySelector?.('ec-add-to-cart form');
    // getAttribute, not form.id: the form has a field named "id", which shadows the property.
    const formId = form?.getAttribute('id');
    for (const control of this.#controls()) {
      if (formId && !control.getAttribute('form')) control.setAttribute('form', formId);
    }
    for (const field of this.querySelectorAll('.ec-po__field')) this.#count(field);
    this.addEventListener('input', this.#onInput);
    this.addEventListener('change', this.#onInput);
    this.#scope.addEventListener('ec:add:start', this.#onAdd);
  }

  disconnectedCallback() {
    this.#scope?.removeEventListener('ec:add:start', this.#onAdd);
  }

  /** What the shopper has entered: { "Engraving": "SR", … }. Empty fields are left out. */
  get values() {
    const values = {};
    for (const control of this.#controls()) {
      if ((control.type === 'checkbox' || control.type === 'radio') && !control.checked) continue;
      const value = control.value.trim();
      // Keyed by the property it's saved as: an engraving field also sends
      // its lettering ("Engraving lettering"), which mustn't overwrite the text.
      const key = control.name.match(/^properties\[(.*)\]$/)?.[1] || control.closest('.ec-po__field').dataset.name;
      if (value) values[key] = value;
    }
    return values;
  }

  #controls() {
    return [...this.querySelectorAll('input, textarea, select')];
  }

  #count(field) {
    const counter = field.querySelector('[data-ec-po-count]');
    const control = field.querySelector('input[maxlength], textarea[maxlength]');
    if (!counter || !control) return;
    const left = control.maxLength - control.value.length;
    counter.textContent = this.dataset.labelLeft.replace('[count]', left);
    counter.toggleAttribute('data-low', left <= Math.min(5, control.maxLength / 4));
  }

  #onInput = (event) => {
    const field = event.target.closest('.ec-po__field');
    if (!field) return;
    this.#count(field);
    // Typing or choosing clears that field's error.
    if (field.hasAttribute('data-invalid')) {
      field.removeAttribute('data-invalid');
      for (const control of field.querySelectorAll('[aria-invalid]')) control.removeAttribute('aria-invalid');
      note(field.querySelector('.ec-note'), '');
      this.#say(this.#missing());
    }
    emit(this, 'ec:options:change', { values: this.values });
  };

  /** Marks empty required fields and names them under the button; returns the first, or null when all are filled. */
  validate() {
    let first = null;
    // An engraving field checks its own text (EC Engraving)
    for (const field of this.querySelectorAll('.ec-po__field:not([data-type="engraving"])')) {
      const controls = [...field.querySelectorAll('input, textarea, select')];
      const invalid = this.#isEmpty(field);
      field.toggleAttribute('data-invalid', invalid);
      for (const control of controls) invalid ? control.setAttribute('aria-invalid', 'true') : control.removeAttribute('aria-invalid');
      const text = invalid ? this.#fieldText(field) : '';
      note(field.querySelector('.ec-note'), text, { tone: 'error' });
      if (invalid && !first) first = { field, control: controls[0], text };
    }
    this.#say(this.#missing());
    return first;
  }

  #isEmpty(field) {
    const controls = [...field.querySelectorAll('input, textarea, select')];
    return controls.some((c) => c.required) && !controls.some((c) => (c.type === 'checkbox' || c.type === 'radio' ? c.checked : c.value.trim() !== ''));
  }

  /** Its name as it reads mid-sentence: "Initials" → "initials", but "UK size" stays. */
  #name(field) {
    const name = field.dataset.name;
    return /^.\p{Lu}/u.test(name) ? name : name.charAt(0).toLocaleLowerCase() + name.slice(1);
  }

  #fieldText(field) {
    const { type } = field.dataset;
    const chosen = type === 'select' || type === 'choice' || type === 'date';
    const label = type === 'checkbox' ? this.dataset.labelTick : chosen ? this.dataset.labelChoose : this.dataset.labelRequired;
    // A tick box's own words are quoted, so they keep their capital.
    return label.replace('[field]', type === 'checkbox' ? field.dataset.name : this.#name(field));
  }

  /** "Still needed: initials and thread colour", or '' when nothing marked is empty. */
  #missing() {
    const names = [...this.querySelectorAll('.ec-po__field[data-invalid]')].map((field) => this.#name(field));
    if (!names.length) return '';
    let list = names.join(', ');
    try {
      list = new Intl.ListFormat(document.documentElement.lang || undefined, { type: 'conjunction' }).format(names);
    } catch {
      // A language tag the browser doesn't know: commas read well enough.
    }
    return this.dataset.labelMissing.replace('[fields]', list);
  }

  /** The line under EC Add to cart. Updates as fields are filled, and goes with the last one. */
  #say(text) {
    const el = this.#scope?.querySelector?.('ec-add-to-cart .ec-note');
    if (!el) return;
    const showing = el.hasAttribute('data-open') ? el.querySelector('.ec-note__text').textContent : '';
    // Someone else's message (a stock error) is theirs to clear.
    if (!text && showing !== this.#said) return;
    if (text !== showing) note(el, text, { tone: 'error' });
    this.#said = text;
  }

  #onAdd = (event) => {
    if (event.target.localName !== 'ec-add-to-cart') return;
    const problem = this.validate();
    if (!problem) return;
    event.preventDefault();
    problem.control.focus({ preventScroll: true });
    problem.field.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    nudge(event.target.querySelector('button[type="submit"]'));
    announce(this.#missing(), { assertive: true });
  };
}

define('ec-product-options', EcProductOptions);
export default EcProductOptions;
