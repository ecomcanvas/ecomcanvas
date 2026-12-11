import { cart, emit, define, motion, announce, roll, nudge, note, swap, dir, sameStore, storeName } from './ec-core.js';
// Lines bring their quantity steppers, but a line added to a cart that was
// empty when the page loaded arrives by section rendering, whose scripts never
// run. Loading the stepper here means its + and − always work.
import './ec-quantity-stepper.js';

const DEFAULT_TRIGGERS = [
  '[data-ec-cart-open]',
  '#cart-icon-bubble', // Dawn
  '.header-actions__cart-icon', // Horizon
  'a[href$="/cart"]',
].join(', ');

// Quantity taps are gathered for this long before one request goes out.
const QUANTITY_DEBOUNCE = 350;

// Several drawers can exist (a playground, a theme with two groups); only the
// most recently connected one answers triggers and adds.
const instances = [];

const phone = matchMedia('(max-width: 640px)');

/**
 * The cart's lines, shared by <ec-cart-drawer> and <ec-cart-page>. Contents
 * come from the element's own section via the Section Rendering API and are
 * diffed by line key, so lines animate in and out and focus is never lost to
 * a wholesale re-render. Quantities are sent once the shopper pauses; a
 * remove is instant and only comes back if Shopify says no.
 */
export class EcCartLines extends HTMLElement {
  #timers = new Map(); // line key → debounce timer
  #confirmed = new Map(); // line key → last quantity the server agreed to
  #fresh = new WeakSet(); // lines that have only just arrived
  #removing = new Set(); // line keys with a remove on its way to the server
  #undoable = new WeakMap(); // undo row → what to put back, and its countdown

  connectedCallback() {
    this.#rememberQuantities();
    this.addEventListener('click', this.#onLineClick);
    this.addEventListener('ec:quantity:change', this.#onQuantity);
    this.addEventListener('input', this.#onNoteInput);
    this.addEventListener('focusout', this.#onNoteBlur);
    document.addEventListener('ec:cart:updated', this.#onCart);
  }

  disconnectedCallback() {
    document.removeEventListener('ec:cart:updated', this.#onCart);
  }

  get sectionId() {
    return this.dataset.ecCartSection;
  }

  /** Whether changes should move (the drawer only animates while open). */
  get animates() {
    return true;
  }

  /** True for a moment after a line first arrives. */
  isFresh(line) {
    return this.#fresh.has(line);
  }

  /** Called after each fresh render is applied, with the lines that arrived. */
  applied() {}

  /* ------------------------------------------------------------ actions */

  #onLineClick = (event) => {
    const remove = event.target.closest('[data-ec-cd-remove]');
    if (remove) this.#remove(remove.closest('.ec-cd__line'));
    const undo = event.target.closest('[data-ec-cd-undo]');
    if (undo) this.#undo(undo.closest('.ec-cd__undo'));
  };

  #onQuantity = (event) => {
    const { source, value } = event.detail;
    if (source === 'api' || source === 'limits') return;
    const line = event.target.closest('.ec-cd__line');
    if (!line) return;
    const key = line.dataset.key;
    line.toggleAttribute('data-pending', true);
    note(line.querySelector('.ec-cd__line-note'), '');
    clearTimeout(this.#timers.get(key));
    this.#timers.set(key, setTimeout(() => this.#commit(line, value), QUANTITY_DEBOUNCE));
  };

  async #commit(line, quantity) {
    const key = line.dataset.key;
    this.#timers.delete(key);
    try {
      await cart.for(this).change({ key, quantity }, { sections: [this.sectionId], source: 'cart' });
      const subtotal = this.querySelector('.ec-cd__subtotal-amount')?.dataset.ecRollValue || this.querySelector('.ec-cd__subtotal-amount')?.textContent.trim();
      announce(`${line.dataset.title}, quantity ${quantity}. Subtotal ${subtotal}.`);
    } catch (error) {
      if (this.#timers.has(key)) return; // a newer change is already queued
      line.removeAttribute('data-pending');
      const stepper = line.querySelector('ec-quantity-stepper');
      const previous = this.#confirmed.get(key);
      if (stepper && previous) stepper.value = previous;
      note(line.querySelector('.ec-cd__line-note'), error.message, { tone: 'error' });
      nudge(line.querySelector('.ec-qty__field'));
      announce(error.message, { assertive: true });
    }
  }

  /** Optimistic: the line leaves at once; it comes back if the server says no. */
  async #remove(line) {
    if (!line || line.hasAttribute('data-removing')) return;
    const key = line.dataset.key;
    clearTimeout(this.#timers.get(key));
    this.#timers.delete(key);
    const hadFocus = line.contains(document.activeElement);
    const undo = this.#undoRow(line);
    const leaving = this.#leave(line);
    this.#removing.add(key);
    try {
      await cart.for(this).remove(key, { sections: [this.sectionId], source: 'cart' });
      this.#removing.delete(key);
      announce((this.dataset.labelRemoved || 'Removed [title].').replace('[title]', line.dataset.title));
      if (undo) leaving.then(() => this.#showUndo(undo, hadFocus));
    } catch (error) {
      this.#removing.delete(key);
      undo?.remove();
      await leaving;
      line.removeAttribute('data-removing');
      line.hidden = false;
      this.#enter(line, true);
      note(line.querySelector('.ec-cd__line-note'), error.message, { tone: 'error' });
      announce(error.message, { assertive: true });
      this.#syncEmpty(true);
    }
  }

  /* ------------------------------------------------------------- undo */

  /** How long a removed line can be brought back, in seconds. 0 turns undo off. */
  get undoSeconds() {
    return Number(this.getAttribute('undo') ?? 6) || 0;
  }

  /** A row that will stand where the line was. Hidden until the remove is confirmed. */
  #undoRow(line) {
    if (!this.undoSeconds) return null;
    const title = line.dataset.title || '';
    let properties = {};
    try {
      const parsed = JSON.parse(line.dataset.properties || '{}');
      properties = Array.isArray(parsed) ? Object.fromEntries(parsed) : parsed || {};
    } catch {
      // No properties we can read: put the plain line back.
    }
    const item = {
      id: Number(line.dataset.variant),
      quantity: this.#confirmed.get(line.dataset.key) || Number(line.querySelector('ec-quantity-stepper input, .ec-qty__input')?.value) || 1,
    };
    if (Object.keys(properties).length) item.properties = properties;
    if (line.dataset.sellingPlan) item.selling_plan = Number(line.dataset.sellingPlan);

    const row = document.createElement('li');
    row.className = 'ec-cd__undo';
    row.hidden = true;
    row.innerHTML =
      '<div class="ec-cd__undo-inner"><p class="ec-cd__undo-text"></p>' +
      '<button type="button" class="ec-cd__undo-button" data-ec-cd-undo><span></span><span class="ec-sr-only"></span></button>' +
      '<span class="ec-cd__undo-time" aria-hidden="true"></span></div>';
    row.querySelector('.ec-cd__undo-text').textContent = (this.dataset.labelRemoved || 'Removed [title].').replace('[title]', title);
    const [label, context] = row.querySelectorAll('.ec-cd__undo-button span');
    label.textContent = this.dataset.labelUndo || 'Undo';
    context.textContent = `, ${title}`;
    this.#undoable.set(row, { item, title });
    line.after(row);
    return row;
  }

  /** Opens the row and starts its countdown, which waits while the row is in use. */
  #showUndo(row, focus) {
    if (!row.isConnected) return;
    row.hidden = false;
    if (this.animates) {
      motion.animate(row, [{ gridTemplateRows: '0fr' }, { gridTemplateRows: '1fr' }], { easing: 'out' });
      motion.animate(row.firstElementChild, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { delay: 60, fill: 'backwards' });
    }
    // The line draining along the bottom is the timer: when it runs out, the row goes.
    const drain = row.querySelector('.ec-cd__undo-time').animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], {
      duration: this.undoSeconds * 1000,
      easing: 'linear',
      fill: 'forwards',
    });
    this.#undoable.get(row).drain = drain;
    const inUse = () => row.matches(':hover') || row.contains(document.activeElement);
    row.addEventListener('pointerenter', () => drain.pause());
    row.addEventListener('focusin', () => drain.pause());
    row.addEventListener('pointerleave', () => !inUse() && drain.playState === 'paused' && drain.play());
    row.addEventListener('focusout', () => requestAnimationFrame(() => !inUse() && drain.playState === 'paused' && drain.play()));
    drain.finished.then(() => this.#closeUndo(row)).catch(() => {});
    if (focus) {
      row.querySelector('[data-ec-cd-undo]').focus({ preventScroll: true });
    }
  }

  async #closeUndo(row) {
    if (!row.isConnected || row.hasAttribute('data-removing')) return;
    row.setAttribute('data-removing', '');
    if (this.animates) {
      await motion.animate(row.firstElementChild, [{ opacity: 1 }, { opacity: 0 }], { duration: 'dur-exit', easing: 'in', fill: 'forwards' }).finished.catch(() => {});
      await motion.animate(row, [{ gridTemplateRows: '1fr' }, { gridTemplateRows: '0fr' }], { duration: 'dur-enter', easing: 'in-out', fill: 'forwards' }).finished.catch(() => {});
    }
    row.remove();
  }

  /** Puts the removed line back: same variant, quantity, properties and plan. */
  async #undo(row) {
    const entry = this.#undoable.get(row);
    const button = row.querySelector('[data-ec-cd-undo]');
    if (!entry || button.getAttribute('aria-busy') === 'true') return;
    const hadFocus = row.contains(document.activeElement);
    button.setAttribute('aria-busy', 'true');
    entry.drain?.pause();
    try {
      await cart.for(this).add([entry.item], { sections: [this.sectionId], source: 'cart' });
      announce((this.dataset.labelRestored || '[title] is back in your cart.').replace('[title]', entry.title));
      emit(this, 'ec:cart:undo', { item: entry.item });
      if (hadFocus) {
        const back = this.querySelector(`.ec-cd__line[data-variant="${entry.item.id}"]:not([data-removing]) [data-ec-cd-remove]`);
        back?.focus({ preventScroll: true });
      }
      this.#closeUndo(row);
    } catch (error) {
      button.removeAttribute('aria-busy');
      nudge(button);
      row.querySelector('.ec-cd__undo-text').textContent = error.message;
      announce(error.message, { assertive: true });
      entry.drain?.play();
    }
  }

  /* ------------------------------------------------------------- note */

  #noteTimer = 0;
  #savedNote = null;

  #onNoteInput = (event) => {
    if (!event.target.matches('.ec-cd__note-input')) return;
    clearTimeout(this.#noteTimer);
    this.#noteTimer = setTimeout(() => this.#saveNote(event.target), 700);
  };

  #onNoteBlur = (event) => {
    if (!event.target.matches('.ec-cd__note-input')) return;
    clearTimeout(this.#noteTimer);
    this.#saveNote(event.target);
  };

  async #saveNote(input) {
    const value = input.value.trim();
    this.#savedNote ??= input.defaultValue.trim();
    if (value === this.#savedNote) return;
    this.#noteStatus(input.dataset.labelSaving || 'Saving…');
    try {
      await cart.for(this).updateNote(value);
      this.#savedNote = value;
      this.#noteStatus(input.dataset.labelSaved || 'Saved');
      setTimeout(() => this.#noteStatus(''), 1800);
    } catch (error) {
      this.#noteStatus(error.message, 'error');
    }
  }

  /** Swaps the small status beside "Add a note" (Saving… → Saved → nothing). */
  #noteStatus(text, tone) {
    const holder = this.querySelector('.ec-cd__note-status');
    if (!holder) return;
    const current = holder.querySelector('span:not([data-leaving])');
    if ((current?.textContent || '') === text) return;
    let next = null;
    if (text) {
      next = document.createElement('span');
      next.textContent = text;
      if (tone === 'error') next.style.color = 'var(--ec-color-error)';
      holder.append(next);
    }
    if (!current) return next && swap(null, next);
    current.dataset.leaving = '';
    swap(current, next).then(() => current.remove());
  }

  /* --------------------------------------------------- applying updates */

  #onCart = async (event) => {
    if (!sameStore(this, event)) return;
    if (event.detail?.source === 'note') return; // nothing here changes
    const html = event.detail?.sections?.[this.sectionId];
    if (html) return this.#apply(html);
    // A change this cart wasn't told about (another component, another
    // tab): fetch its section and catch up.
    try {
      const sections = await cart.for(this).renderSections([this.sectionId]);
      if (sections[this.sectionId]) this.#apply(sections[this.sectionId]);
    } catch {
      // Offline: the next change brings the lines up to date.
    }
  };

  #apply(html) {
    const fresh = new DOMParser().parseFromString(html, 'text/html').querySelector(this.localName);
    if (!fresh) return;
    const animate = this.animates;
    const list = this.querySelector('.ec-cd__lines');
    const freshLines = [...fresh.querySelectorAll('.ec-cd__line')];
    const freshKeys = new Set(freshLines.map((l) => l.dataset.key));
    // Undo rows live in the list too; they have no key and look after themselves.
    const current = new Map([...list.children].filter((li) => li.dataset.key).map((li) => [li.dataset.key, li]));
    const added = [];

    for (const [key, li] of current) {
      if (freshKeys.has(key)) continue;
      if (li.hasAttribute('data-removing')) this.#leaving.get(li)?.then(() => li.remove()) ?? li.remove();
      else animate ? this.#leave(li).then(() => li.remove()) : li.remove();
    }

    let previous = null;
    for (const freshLine of freshLines) {
      const existing = current.get(freshLine.dataset.key);
      // An older answer can still list a line the shopper has since removed;
      // it stays gone unless Shopify refuses the remove.
      if (existing && this.#removing.has(freshLine.dataset.key)) continue;
      if (existing && !existing.hasAttribute('data-removing')) {
        this.#update(existing, freshLine, animate);
        previous = existing;
        continue;
      }
      const node = document.importNode(freshLine, true);
      if (previous) previous.after(node);
      else list.prepend(node);
      added.push(node);
      this.#fresh.add(node);
      setTimeout(() => this.#fresh.delete(node), 1500);
      previous = node;
      this.#enter(node, animate);
    }

    // Totals and count
    const swapNumber = (selector) => {
      const next = fresh.querySelector(selector)?.textContent.trim();
      if (next == null) return;
      for (const el of this.querySelectorAll(selector)) animate ? roll(el, next) : ((el.textContent = next), (el.dataset.ecRollValue = next));
    };
    swapNumber('.ec-cd__subtotal-amount');
    swapNumber('.ec-cd__count');

    // Add-ons rendered inside the cart (EC Cart upsell, EC Gift wrap) update
    // themselves from the fresh render.
    for (const region of this.querySelectorAll('[data-ec-cd-region]')) {
      const next = fresh.querySelector(`[data-ec-cd-region="${region.dataset.ecCdRegion}"]`);
      if (next) region.syncFrom?.(next, { animate });
    }

    this.#rememberQuantities(fresh);
    this.#syncEmpty(animate, fresh.hasAttribute('data-empty'));

    this.applied(added, animate);
  }

  #update(line, fresh, animate) {
    // A line's error stays until that line changes again; another line
    // succeeding doesn't clear it.
    if (line.hasAttribute('data-pending') && !this.#timers.has(line.dataset.key)) {
      line.removeAttribute('data-pending');
      note(line.querySelector('.ec-cd__line-note'), '');
    }
    // Properties and discounts on the line (a quantity break arriving or leaving).
    const details = line.querySelector('[data-ec-cd-details]');
    const freshDetails = fresh.querySelector('[data-ec-cd-details]');
    if (details && freshDetails && details.innerHTML !== freshDetails.innerHTML) details.innerHTML = freshDetails.innerHTML;

    const price = line.querySelector('.ec-cd__price');
    const nextPrice = fresh.querySelector('.ec-cd__price')?.textContent.trim();
    if (price && nextPrice) animate ? roll(price, nextPrice) : (price.textContent = nextPrice);

    // Only correct the stepper if the shopper isn't mid-change on it.
    const stepper = line.querySelector('ec-quantity-stepper');
    const freshStepper = fresh.querySelector('ec-quantity-stepper');
    if (stepper && freshStepper && !this.#timers.has(line.dataset.key)) {
      const max = freshStepper.getAttribute('max');
      if (max) stepper.setAttribute('max', max);
      else stepper.removeAttribute('max');
      const value = Number(freshStepper.querySelector('input')?.value);
      if (value && stepper.value !== value) stepper.value = value;
    }
  }

  #rememberQuantities(root = this) {
    for (const line of root.querySelectorAll('.ec-cd__line')) {
      const value = Number(line.querySelector('ec-quantity-stepper input, .ec-qty__input')?.value);
      if (value) this.#confirmed.set(line.dataset.key, value);
    }
  }

  /* --------------------------------------------------------- line motion */

  #leaving = new WeakMap();

  /** Fades the line out, then closes the gap it leaves. */
  #leave(line) {
    line.setAttribute('data-removing', '');
    const inner = line.querySelector('.ec-cd__line-inner');
    const fade = motion.animate(inner, [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: `translateX(${12 * dir(this)}px)` }], {
      duration: 'dur-exit',
      easing: 'in',
      fill: 'forwards',
    });
    const done = fade.finished
      .then(
        () =>
          motion.animate(line, [{ gridTemplateRows: '1fr' }, { gridTemplateRows: '0fr' }], {
            duration: 'dur-enter',
            easing: 'in-out',
            fill: 'forwards',
          }).finished,
      )
      .catch(() => {})
      .then(() => {
        line.hidden = true;
        line.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      });
    this.#leaving.set(line, done);
    this.#syncEmpty(true);
    return done;
  }

  /** Opens a gap, then the line settles into it. */
  #enter(line, animate) {
    if (!animate) return;
    const inner = line.querySelector('.ec-cd__line-inner');
    motion.animate(line, [{ gridTemplateRows: '0fr' }, { gridTemplateRows: '1fr' }], { duration: 'dur-enter', easing: 'out' });
    motion.animate(inner, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'translateY(0)' }], {
      duration: 'dur-enter',
      easing: 'out',
      delay: 60,
      fill: 'backwards',
    });
  }

  /** A quiet wash over a line that just arrived, so the eye finds it. */
  highlight(line) {
    line.setAttribute('data-new', '');
    setTimeout(() => line.removeAttribute('data-new'), 1200);
  }

  /* ----------------------------------------------------------- empty */

  #syncEmpty(animate, emptyFromServer) {
    const remaining = [...this.querySelectorAll('.ec-cd__line:not([data-removing])')].length;
    const empty = emptyFromServer ?? remaining === 0;
    if (empty === this.hasAttribute('data-empty')) return;
    this.toggleAttribute('data-empty', empty);

    const filled = ['.ec-cd__foot', '.ec-cd__rewards', '.ec-cd__extras'].map((s) => this.querySelector(s));
    const show = empty ? [this.querySelector('.ec-cd__empty')] : filled;
    const hide = empty ? filled : [this.querySelector('.ec-cd__empty')];
    for (const el of hide.filter(Boolean)) el.hidden = true;
    for (const el of show.filter(Boolean)) {
      el.hidden = false;
      if (animate) {
        motion.animate(el, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], {
          duration: 'dur-enter',
          easing: 'out',
          delay: empty ? 220 : 0,
          fill: 'backwards',
        });
      }
    }
  }
}

/**
 * <ec-cart-drawer>
 * A side panel (bottom sheet on phones) built on a modal <dialog>: the page
 * behind is inert, focus stays inside, Escape closes, focus returns to what
 * opened it. The lines themselves are EcCartLines, above.
 */
class EcCartDrawer extends EcCartLines {
  #opener = null;
  #closing = null;

  connectedCallback() {
    this.dialog = this.querySelector('dialog');
    this.panel = this.querySelector('.ec-cd__panel');
    this.scrim = this.querySelector('.ec-cd__scrim');
    if (!this.dialog) return;
    instances.push(this);
    super.connectedCallback();

    this.addEventListener('click', this.#onClick);
    this.addEventListener('ec:upsell:add', this.#onInsideAdd);
    this.addEventListener('ec:gift-wrap:change', this.#onInsideAdd);
    this.dialog.addEventListener('cancel', this.#onCancel);
    document.addEventListener('click', this.#onTrigger, { capture: true });
    document.addEventListener('ec:add:success', this.#onAdded);
    this.querySelector('.ec-cd__head')?.addEventListener('pointerdown', this.#onDragStart);
  }

  disconnectedCallback() {
    // Never registered without a dialog, and splice(-1) would drop another drawer.
    const index = instances.indexOf(this);
    if (index < 0) return;
    instances.splice(index, 1);
    super.disconnectedCallback();
    document.removeEventListener('click', this.#onTrigger, { capture: true });
    document.removeEventListener('ec:add:success', this.#onAdded);
    this.#unlockScroll();
  }

  get isOpen() {
    return this.dialog?.open && !this.#closing;
  }

  /** Lines only move while the drawer is open to be seen. */
  get animates() {
    return this.isOpen;
  }

  /** On the cart page itself (EC Cart page) the page is the cart, so the
   *  drawer stands down. */
  get #active() {
    const store = storeName(this);
    const mine = instances.filter((d) => storeName(d) === store);
    const page = [...document.querySelectorAll('ec-cart-page:not([data-preview])')].some((p) => storeName(p) === store);
    return mine[mine.length - 1] === this && !page;
  }

  #onClick = (event) => {
    if (!event.target.closest('[data-ec-cd-close]')) return;
    if (!event.target.closest('a[href]')) event.preventDefault();
    this.close();
  };

  applied(added, animate) {
    // Opened by an add: mark what arrived once the panel is in.
    if (!animate) for (const node of added) this.highlight(node);
    this.#land();
  }

  /* ------------------------------------------------------- open / close */

  open(opener = document.activeElement) {
    if (this.isOpen) return;
    this.#closing = null;
    this.#opener = opener;
    this.panel.getAnimations().forEach((a) => a.cancel());
    this.scrim.getAnimations().forEach((a) => a.cancel());
    this.#lockScroll();
    this.dialog.showModal();
    this.toggleAttribute('open', true);

    motion.animate(this.panel, [{ transform: this.#offscreen() }, { transform: 'translate(0, 0)' }], {
      duration: 'dur-panel',
      easing: 'out',
    });
    motion.animate(this.scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 'dur-panel', easing: 'out' });
    emit(this, 'ec:drawer:open');
  }

  async close() {
    if (!this.dialog.open || this.#closing) return this.#closing;
    const from = getComputedStyle(this.panel).transform;
    const scrimFrom = getComputedStyle(this.scrim).opacity;
    this.panel.getAnimations().forEach((a) => a.cancel());
    this.scrim.getAnimations().forEach((a) => a.cancel());

    this.#closing = Promise.all([
      motion.animate(this.panel, [{ transform: from === 'none' ? 'translate(0, 0)' : from }, { transform: this.#offscreen() }], {
        duration: 'dur-exit',
        easing: 'in',
        fill: 'forwards',
      }).finished,
      motion.animate(this.scrim, [{ opacity: scrimFrom }, { opacity: 0 }], { duration: 'dur-exit', easing: 'in', fill: 'forwards' })
        .finished,
    ])
      .catch(() => {})
      .then(() => {
        this.dialog.close();
        this.removeAttribute('open');
        this.panel.getAnimations().forEach((a) => a.cancel());
        this.scrim.getAnimations().forEach((a) => a.cancel());
        this.panel.style.transform = '';
        this.#unlockScroll();
        if (this.#opener?.isConnected) this.#opener.focus({ preventScroll: true });
        this.#closing = null;
        emit(this, 'ec:drawer:close');
      });
    return this.#closing;
  }

  #offscreen() {
    return phone.matches ? 'translate(0, 100%)' : `translate(${100 * dir(this)}%, 0)`;
  }

  #onCancel = (event) => {
    event.preventDefault(); // Escape: run our own exit instead of an instant close
    this.close();
  };

  #onTrigger = (event) => {
    if (!this.#active || this.contains(event.target)) return;
    const trigger = event.target.closest?.(this.getAttribute('trigger') || DEFAULT_TRIGGERS);
    if (!trigger || storeName(trigger) !== storeName(this)) return;
    const target = trigger.getAttribute('data-ec-cart-open');
    if (target && target !== this.sectionId) return;
    event.preventDefault();
    event.stopPropagation();
    this.open(trigger);
  };

  #onAdded = (event) => {
    if (!sameStore(this, event)) return;
    if (!this.#active || !this.hasAttribute('open-on-add')) return;
    // EC Add to cart set to stay, or about to leave for the cart page.
    const after = event.target.closest?.('[after-add]')?.getAttribute('after-add');
    if (after === 'stay' || after === 'cart-page') return;
    const source = event.target.querySelector?.('button') || event.target;
    // Where the add was pressed, measured before anything moves or closes.
    const from = source.getBoundingClientRect?.();
    this.open(source);
    if (!from?.width || motion.reduced(this)) return;
    const ids = (event.detail?.items || []).map((item) => String(item.id)).slice(0, 4);
    this.#landing = { from, ids, until: performance.now() + 1500 };
    // The line is usually here already; if the cart catches up a moment
    // later, #apply tries again.
    requestAnimationFrame(() => this.#land());
  };

  /** Adds made inside the drawer (EC Cart upsell, EC Gift wrap) land the
   *  same way, from the row or tick that added them. */
  #onInsideAdd = (event) => {
    const { id, from, added = true } = event.detail || {};
    if (!added || !id || !from?.width || !this.dialog.open || motion.reduced(this)) return;
    this.#landing = { from, ids: [String(id)], until: performance.now() + 1500 };
    requestAnimationFrame(() => this.#land());
  };

  /* -------------------------------------------------------- the landing */

  #landing = null;

  /** The signature moment: what was just added flies from the button that
   *  added it and lands in its line. A copy of the line's picture travels in
   *  the dialog's own layer (the panel and its list both clip); the real
   *  picture takes over as it lands. */
  #land() {
    const landing = this.#landing;
    if (!landing || !this.dialog.open) return;
    if (performance.now() > landing.until) return void (this.#landing = null);
    const lines = landing.ids.map((id) => this.querySelector(`.ec-cd__line[data-variant="${CSS.escape(id)}"]:not([data-removing])`));
    if (!lines.length || lines.some((line) => !line)) return; // not rendered yet
    this.#landing = null;
    [...new Set(lines)].forEach((line, i) => this.#fly(line, landing.from, i * 70));
  }

  #fly(line, from, delay) {
    const media = line.querySelector('.ec-cd__media');
    const inner = line.querySelector('.ec-cd__line-inner');
    const body = this.querySelector('.ec-cd__body');
    if (!media || !inner) return;

    // Bring the line into the list's view, then find where its picture
    // rests: the panel may still be sliding in and the line still opening,
    // so work from layout, not from where things are this frame.
    const view = body?.getBoundingClientRect();
    let box = line.getBoundingClientRect();
    if (view && box.top < view.top) body.scrollTop -= view.top - box.top;
    else if (view && box.top + 100 > view.bottom) body.scrollTop += box.top + 100 - view.bottom;
    box = line.getBoundingClientRect();
    const panel = this.panel.getBoundingClientRect();
    const at = media.getBoundingClientRect();
    const within = inner.getBoundingClientRect();
    const width = media.offsetWidth;
    const height = media.offsetHeight;
    const left = this.panel.offsetLeft + (box.left - panel.left) + (at.left - within.left);
    const top = this.panel.offsetTop + (box.top - panel.top) + (at.top - within.top);

    const flyer = document.createElement('span');
    flyer.className = 'ec-cd__flyer';
    flyer.setAttribute('aria-hidden', 'true');
    flyer.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
    const tile = document.createElement('span');
    tile.className = 'ec-cd__flyer-tile';
    const picture = media.querySelector('img')?.cloneNode();
    if (picture) {
      picture.removeAttribute('loading');
      tile.append(picture);
    }
    flyer.append(tile);
    this.dialog.append(flyer);

    const dx = from.left + from.width / 2 - (left + width / 2);
    const dy = from.top + from.height / 2 - (top + height / 2);
    // Further to go takes a little longer, within limits.
    const duration = motion.duration(this, Math.min(640, Math.max(420, 320 + Math.hypot(dx, dy) * 0.3)));
    const options = { duration, delay: motion.duration(this, delay), fill: 'both' };
    // A new line's picture is the one in flight, so its place stays empty
    // until it lands. A line that was already there keeps its picture and
    // the copy melts into it.
    const fresh = this.isFresh(line);
    if (fresh) media.style.opacity = '0';

    // Across and down on different curves, so the path bends like a toss
    // instead of sliding along a ruler.
    flyer.animate([{ transform: `translateX(${dx}px)` }, { transform: 'translateX(0)' }], {
      ...options,
      easing: 'cubic-bezier(0.3, 0, 0.2, 1)',
    });
    const drop = tile.animate(
      [
        { transform: `translateY(${dy}px) scale(0.3)`, opacity: 0, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
        { transform: `translateY(${dy * 0.62 - 26}px) scale(1.12)`, opacity: 1, offset: 0.35, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' },
        { transform: 'translateY(0) scale(1)', opacity: 1, offset: fresh ? 1 : 0.82 },
        { transform: 'translateY(0) scale(1)', opacity: fresh ? 1 : 0 },
      ],
      options,
    );
    const done = () => {
      flyer.remove();
      media.style.opacity = '';
      // It lands with a little weight
      motion.animate(media, [{ scale: '0.9' }, { scale: '1' }], { duration: 'dur-enter', easing: 'spring' });
    };
    drop.finished.then(done, done);
  }

  /* --------------------------------------------------------- scroll lock */

  #lockScroll() {
    const root = document.documentElement;
    if (root.dataset.ecScrollLock) return;
    // Kept as padding so the page doesn't widen, unless the theme already
    // reserves the scrollbar's space (scrollbar-gutter: stable).
    const reserved = getComputedStyle(root).scrollbarGutter.includes('stable');
    const gutter = reserved ? 0 : window.innerWidth - root.clientWidth;
    root.dataset.ecScrollLock = '';
    root.style.overflow = 'hidden';
    if (gutter > 0) document.body.style.paddingRight = `${gutter}px`;
  }

  #unlockScroll() {
    const root = document.documentElement;
    if (!('ecScrollLock' in root.dataset)) return;
    delete root.dataset.ecScrollLock;
    root.style.overflow = '';
    document.body.style.paddingRight = '';
  }

  /* -------------------------------------------------------- swipe down */

  #onDragStart = (event) => {
    if (!phone.matches || event.button !== 0 || event.target.closest('button, a')) return;
    const head = event.currentTarget;
    const startY = event.clientY;
    const startT = performance.now();
    const height = this.panel.getBoundingClientRect().height;
    let dy = 0;
    try {
      head.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already up; without capture, moves over the head still count.
    }
    this.panel.getAnimations().forEach((a) => a.cancel());

    const move = (e) => {
      dy = e.clientY - startY;
      // Dragging up past the top resists; down follows the finger.
      const y = dy < 0 ? dy * 0.2 : dy;
      this.panel.style.transform = `translate(0, ${y}px)`;
      this.scrim.style.opacity = String(1 - Math.max(0, dy) / height);
    };
    const end = () => {
      head.removeEventListener('pointermove', move);
      head.removeEventListener('pointerup', end);
      head.removeEventListener('pointercancel', end);
      const velocity = dy / (performance.now() - startT);
      const from = this.panel.style.transform;
      this.panel.style.transform = '';
      this.scrim.style.opacity = '';
      if (dy > height * 0.3 || velocity > 0.6) {
        this.panel.animate([{ transform: from }, { transform: from }], { duration: 1, fill: 'forwards' });
        this.close();
      } else {
        motion.animate(this.panel, [{ transform: from }, { transform: 'translate(0, 0)' }], { duration: 'dur-enter', easing: 'spring' });
      }
    };
    head.addEventListener('pointermove', move);
    head.addEventListener('pointerup', end);
    head.addEventListener('pointercancel', end);
  };
}

define('ec-cart-drawer', EcCartDrawer);
export default EcCartDrawer;
