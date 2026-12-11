import { define, emit, note, nudge, announce, motion, dir } from './ec-core.js';

const pad = (n) => String(n).padStart(2, '0');
const iso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
// Noon, so a day never slips across midnight with daylight saving.
const parse = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value || '') ? new Date(`${value}T12:00:00`) : null);

/**
 * <ec-date-picker>
 * Upgrades a native date input into a field and a calendar. The input stays
 * in the page (out of sight) holding the value as YYYY-MM-DD, so forms,
 * validation and anything listening for `change` carry on working. Without
 * this script the native field is simply used.
 *
 * Keys in the calendar: arrows move a day or a week, Page Up and Page Down
 * a month, Home and End to the ends of the week, Enter or Space chooses,
 * Escape closes. Days that can't be chosen are skipped.
 */
class EcDatePicker extends HTMLElement {
  #scope = null;
  #view = null; // first of the month on show
  #closing = 0;
  #own = false; // true while this element is the one changing the input
  #watch = null;

  connectedCallback() {
    this.input = this.querySelector('[data-ec-dp-input]');
    this.trigger = this.querySelector('[data-ec-dp-trigger]');
    this.panel = this.querySelector('[data-ec-dp-popover]');
    this.grid = this.querySelector('[data-ec-dp-grid]');
    this.ring = this.querySelector('[data-ec-dp-ring]');
    if (!this.input || !this.trigger || !this.panel) return;

    this.locale = document.documentElement.lang || undefined;
    this.closed = new Set((this.dataset.closed || '').split(',').filter(Boolean).map(Number));
    this.blackout = new Set((this.dataset.blackout || '').split(',').filter(Boolean));
    this.weekStart = Number(this.dataset.weekStart ?? 1);

    // Hand over from the native field.
    this.input.tabIndex = -1;
    this.input.setAttribute('aria-hidden', 'true');
    this.trigger.hidden = false;
    this.toggleAttribute('data-on', true);
    this.panel.dataset.state = 'closed';
    this.#weekdays();
    this.#show(false);

    this.trigger.addEventListener('click', this.#onTrigger);
    this.panel.addEventListener('click', this.#onClick);
    this.panel.addEventListener('keydown', this.#onKey);
    this.addEventListener('focusout', this.#onFocusOut);
    this.input.addEventListener('change', this.#onNative);
    this.input.addEventListener('invalid', this.#onInvalid);
    // A label's click, or a form sending focus to its first empty field,
    // lands on the hidden input: pass it to the field that can be seen.
    this.input.addEventListener('focus', this.#onInputFocus);
    // A form that turns its fields off and on (EC Gift recipient) does it
    // to the input; the field that's seen follows.
    this.trigger.disabled = this.input.disabled;
    this.#watch = new MutationObserver(() => (this.trigger.disabled = this.input.disabled));
    this.#watch.observe(this.input, { attributes: true, attributeFilter: ['disabled'] });
    document.addEventListener('pointerdown', this.#onOutside);

    if (this.dataset.attach === 'product') {
      this.#scope = this.closest('[data-ec-scope]') || this.closest('.shopify-section') || document;
      // getAttribute, not form.id: the form has a field named "id".
      const formId = this.#scope.querySelector?.('ec-add-to-cart form')?.getAttribute('id');
      if (formId && !this.input.getAttribute('form')) this.input.setAttribute('form', formId);
      this.#scope.addEventListener('ec:add:start', this.#onAdd);
    }
  }

  disconnectedCallback() {
    document.removeEventListener('pointerdown', this.#onOutside);
    this.#watch?.disconnect();
    this.#scope?.removeEventListener('ec:add:start', this.#onAdd);
    clearTimeout(this.#closing);
  }

  /* ------------------------------------------------------------- API */

  /** The chosen date as YYYY-MM-DD, or ''. */
  get value() {
    return this.input.value;
  }
  set value(next) {
    this.#set(next || '', { tell: true });
  }

  get isOpen() {
    return this.panel.dataset.state === 'open';
  }

  /** Whether a date can be chosen: inside the window, not a closed weekday, not left out. */
  allows(value) {
    const date = parse(value);
    if (!date) return false;
    const { min, max } = this.input;
    if ((min && value < min) || (max && value > max)) return false;
    return !this.closed.has(date.getDay()) && !this.blackout.has(value);
  }

  open() {
    if (this.isOpen || this.input.disabled) return;
    clearTimeout(this.#closing);
    // Nothing chosen: open on today when today can be chosen (a field that
    // reaches back into the past shouldn't open a year ago), or else on the
    // first day that can.
    const today = new Date();
    const start = parse(this.value) || (this.allows(iso(today)) ? today : this.#firstAllowed()) || today;
    this.#view = new Date(start.getFullYear(), start.getMonth(), 1, 12);
    this.#render();
    this.panel.hidden = false;
    this.#place();
    this.panel.getBoundingClientRect();
    this.panel.dataset.state = 'open';
    this.trigger.setAttribute('aria-expanded', 'true');
    this.#moveRing(true);
    this.#focusDay(this.value && this.allows(this.value) ? this.value : iso(start));
    emit(this, 'ec:date:open');
  }

  close({ focus = true } = {}) {
    if (!this.isOpen) return;
    this.panel.dataset.state = 'closed';
    this.trigger.setAttribute('aria-expanded', 'false');
    clearTimeout(this.#closing);
    this.#closing = setTimeout(() => (this.panel.hidden = true), motion.reduced(this) ? 0 : motion.duration(this, 'dur-exit'));
    if (focus) this.trigger.focus({ preventScroll: true });
    emit(this, 'ec:date:close');
  }

  /** Show the "please choose a date" message (or another) and shake the field. */
  warn(message = this.dataset.labelRequired) {
    this.toggleAttribute('data-invalid', true);
    note(this.querySelector('.ec-note'), message, { tone: 'error' });
    nudge(this.trigger);
    announce(message, { assertive: true });
    this.trigger.focus({ preventScroll: true });
  }

  /* -------------------------------------------------------- internals */

  #set(value, { tell }) {
    if (value && !this.allows(value)) return false;
    const changed = this.input.value !== value;
    this.#own = true;
    this.input.value = value;
    if (changed && tell) {
      this.input.dispatchEvent(new Event('input', { bubbles: true }));
      this.input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    this.#own = false;
    this.#show(changed);
    if (changed) {
      this.removeAttribute('data-invalid');
      note(this.querySelector('.ec-note'), '');
      emit(this, 'ec:date:change', { value, date: parse(value) });
    }
    return true;
  }

  // The words on the field.
  #show(animate) {
    const el = this.querySelector('[data-ec-dp-value]');
    const date = parse(this.value);
    const text = date
      ? date.toLocaleDateString(this.locale, { weekday: 'short', day: 'numeric', month: 'long', year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
      : this.dataset.labelPlaceholder;
    el.toggleAttribute('data-empty', !date);
    const clear = this.querySelector('[data-ec-dp-clear]');
    if (clear) clear.hidden = !date || this.input.required;
    if (el.textContent === text) return;
    el.textContent = text;
    if (animate && !motion.reduced(this)) {
      motion.animate(el, [{ opacity: 0, transform: 'translateY(0.35em)' }, { opacity: 1, transform: 'none' }], { duration: 'dur-enter', easing: 'out' });
    }
  }

  #weekdays() {
    const row = this.querySelector('[data-ec-dp-weekdays]');
    const format = new Intl.DateTimeFormat(this.locale, { weekday: 'narrow' });
    // 4 January 1970 was a Sunday.
    row.replaceChildren(
      ...Array.from({ length: 7 }, (_, i) => {
        const cell = document.createElement('span');
        cell.textContent = format.format(new Date(1970, 0, 4 + ((i + this.weekStart) % 7), 12));
        return cell;
      }),
    );
  }

  #firstAllowed() {
    const from = parse(this.input.min) || new Date();
    for (let i = 0; i < 370; i += 1) {
      const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12);
      if (this.allows(iso(date))) return date;
    }
    return null;
  }

  #monthAllowed(first) {
    const min = parse(this.input.min);
    const max = parse(this.input.max);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0, 12);
    return !(min && last < new Date(min.getFullYear(), min.getMonth(), min.getDate(), 12)) && !(max && first > max);
  }

  // Draw the month on show.
  #render() {
    const view = this.#view;
    const today = iso(new Date());
    const label = new Intl.DateTimeFormat(this.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    this.querySelector('[data-ec-dp-month]').textContent = view.toLocaleDateString(this.locale, { month: 'long', year: 'numeric' });
    for (const day of this.grid.querySelectorAll('.ec-dp__day')) day.remove();
    const count = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    const offset = (view.getDay() - this.weekStart + 7) % 7;
    for (let n = 1; n <= count; n += 1) {
      const date = new Date(view.getFullYear(), view.getMonth(), n, 12);
      const value = iso(date);
      const ok = this.allows(value);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ec-dp__day';
      button.dataset.date = value;
      button.textContent = String(n);
      button.tabIndex = -1;
      if (n === 1) button.style.gridColumnStart = String(offset + 1);
      if (!ok) button.setAttribute('aria-disabled', 'true');
      if (value === today) button.toggleAttribute('data-today', true);
      button.setAttribute('aria-pressed', String(value === this.value));
      const extra = [value === today ? this.dataset.labelToday : '', ok ? '' : this.dataset.labelUnavailable].filter(Boolean).join(', ');
      button.setAttribute('aria-label', extra ? `${label.format(date)}, ${extra}` : label.format(date));
      this.grid.append(button);
    }
    for (const nav of this.querySelectorAll('[data-ec-dp-step]')) {
      const to = new Date(view.getFullYear(), view.getMonth() + Number(nav.dataset.ecDpStep), 1, 12);
      nav.setAttribute('aria-disabled', String(!this.#monthAllowed(to)));
    }
  }

  // Put the ring on the chosen day, if it's in this month. `jump` places it
  // without the glide.
  #moveRing(jump) {
    const day = this.value && this.grid.querySelector(`[data-date="${this.value}"]`);
    this.ring.toggleAttribute('data-jump', Boolean(jump) || !this.ring.hasAttribute('data-on'));
    if (!day) return this.ring.removeAttribute('data-on');
    this.ring.style.setProperty('--ec-dp-x', `${day.offsetLeft}px`);
    this.ring.style.setProperty('--ec-dp-y', `${day.offsetTop}px`);
    this.ring.toggleAttribute('data-on', true);
  }

  // Above the field when there's no room below; nudged back on screen sideways.
  #place() {
    this.panel.style.setProperty('--ec-dp-shift', '0px');
    this.panel.dataset.side = 'bottom';
    const field = this.trigger.getBoundingClientRect();
    const height = this.panel.offsetHeight;
    if (window.innerHeight - field.bottom < height + 12 && field.top > height + 12) this.panel.dataset.side = 'top';
    const rect = this.panel.getBoundingClientRect();
    let shift = 0;
    if (rect.right > window.innerWidth - 8) shift = window.innerWidth - 8 - rect.right;
    if (rect.left + shift < 8) shift = 8 - rect.left;
    this.panel.style.setProperty('--ec-dp-shift', `${Math.round(shift)}px`);
  }

  #focusDay(value) {
    const days = [...this.grid.querySelectorAll('.ec-dp__day')];
    const target = days.find((day) => day.dataset.date === value) || days.find((day) => !day.hasAttribute('aria-disabled')) || days[0];
    for (const day of days) day.tabIndex = day === target ? 0 : -1;
    target?.focus({ preventScroll: true });
  }

  // Go to another month. Arrows slide it; the keyboard just changes it.
  #step(delta, { animate = false, focus = null } = {}) {
    const to = new Date(this.#view.getFullYear(), this.#view.getMonth() + delta, 1, 12);
    if (!this.#monthAllowed(to)) return false;
    const draw = () => {
      this.#view = to;
      this.#render();
      this.#moveRing(true);
      if (focus) this.#focusDay(focus);
    };
    if (!animate || motion.reduced(this)) return draw(), true;
    const way = delta * dir(this);
    motion
      .animate(this.grid, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-10 * way}px)` }], { duration: 'dur-press', easing: 'in' })
      .finished.catch(() => {})
      .then(() => {
        draw();
        motion.animate(this.grid, [{ opacity: 0, transform: `translateX(${10 * way}px)` }, { opacity: 1, transform: 'none' }], { duration: 'dur-enter', easing: 'out' });
      });
    return true;
  }

  // The nearest day that can be chosen, going one way from a date.
  #seek(from, step) {
    for (let i = 1; i <= 62; i += 1) {
      const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + step * i, 12);
      const value = iso(date);
      if ((this.input.min && value < this.input.min) || (this.input.max && value > this.input.max)) return null;
      if (this.allows(value)) return date;
    }
    return null;
  }

  #choose(value) {
    const sameMonth = this.ring.hasAttribute('data-on');
    if (!this.#set(value, { tell: true })) return;
    for (const day of this.grid.querySelectorAll('.ec-dp__day')) day.setAttribute('aria-pressed', String(day.dataset.date === value));
    this.#moveRing(!sameMonth);
    // Let the ring arrive before the calendar leaves.
    const wait = motion.reduced(this) ? 0 : sameMonth ? motion.duration(this, 'dur-enter') * 0.7 : motion.duration(this, 'dur-hover');
    // Held in #closing, so opening again in the meantime cancels it.
    clearTimeout(this.#closing);
    this.#closing = setTimeout(() => this.close(), wait);
  }

  #onTrigger = () => (this.isOpen ? this.close() : this.open());

  #onInputFocus = () => this.trigger.focus({ preventScroll: true });

  #onClick = (event) => {
    const nav = event.target.closest('[data-ec-dp-step]');
    if (nav) {
      if (nav.getAttribute('aria-disabled') !== 'true') this.#step(Number(nav.dataset.ecDpStep), { animate: true });
      return;
    }
    if (event.target.closest('[data-ec-dp-clear]')) {
      this.#set('', { tell: true });
      this.close();
      return;
    }
    const day = event.target.closest('.ec-dp__day');
    if (day && !day.hasAttribute('aria-disabled')) this.#choose(day.dataset.date);
  };

  #onKey = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      return this.close();
    }
    const day = event.target.closest('.ec-dp__day');
    if (!day) return;
    const from = parse(day.dataset.date);
    const way = dir(this);
    let to = null;
    if (event.key === 'ArrowRight') to = this.#seek(from, way);
    else if (event.key === 'ArrowLeft') to = this.#seek(from, -way);
    else if (event.key === 'ArrowDown') to = this.#seek(new Date(from.getFullYear(), from.getMonth(), from.getDate() + 6, 12), 1);
    else if (event.key === 'ArrowUp') to = this.#seek(new Date(from.getFullYear(), from.getMonth(), from.getDate() - 6, 12), -1);
    else if (event.key === 'Home') to = this.#seek(new Date(from.getFullYear(), from.getMonth(), from.getDate() - ((from.getDay() - this.weekStart + 7) % 7) - 1, 12), 1);
    else if (event.key === 'End') to = this.#seek(new Date(from.getFullYear(), from.getMonth(), from.getDate() + (6 - ((from.getDay() - this.weekStart + 7) % 7)) + 1, 12), -1);
    else if (event.key === 'PageDown' || event.key === 'PageUp') {
      const delta = event.key === 'PageDown' ? 1 : -1;
      const same = new Date(from.getFullYear(), from.getMonth() + delta, Math.min(from.getDate(), new Date(from.getFullYear(), from.getMonth() + delta + 1, 0).getDate()), 12);
      to = this.allows(iso(same)) ? same : this.#seek(same, 1) || this.#seek(same, -1);
    } else return;
    event.preventDefault();
    if (!to) return;
    const months = (to.getFullYear() - this.#view.getFullYear()) * 12 + to.getMonth() - this.#view.getMonth();
    if (months) this.#step(months, { focus: iso(to) });
    else this.#focusDay(iso(to));
  };

  #onFocusOut = (event) => {
    if (this.isOpen && event.relatedTarget && !this.contains(event.relatedTarget)) this.close({ focus: false });
  };

  #onOutside = (event) => {
    if (this.isOpen && !this.contains(event.target)) this.close({ focus: false });
  };

  // Something else set the input (a script, autofill): catch up.
  #onNative = () => {
    if (this.#own) return;
    this.#show(true);
    if (this.isOpen) {
      this.#render();
      this.#moveRing(true);
    }
  };

  #onInvalid = (event) => {
    event.preventDefault();
    this.warn(this.input.validity.customError ? this.input.validationMessage : this.dataset.labelRequired);
  };

  #onAdd = (event) => {
    if (event.target.localName !== 'ec-add-to-cart' || !this.input.required || this.value) return;
    event.preventDefault();
    this.warn();
    nudge(event.target.querySelector('button[type="submit"]'));
  };
}

define('ec-date-picker', EcDatePicker);
export default EcDatePicker;
