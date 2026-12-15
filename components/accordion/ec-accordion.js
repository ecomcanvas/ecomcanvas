import { define, emit, motion } from './ec-core.js';

/**
 * <ec-accordion>
 * Native <details> rows that open and close with an eased height instead of
 * snapping. Works fully without JavaScript (it's just <details>); this adds
 * the motion, "one open at a time", and arrow keys between headings.
 */
class EcAccordion extends HTMLElement {
  connectedCallback() {
    this.addEventListener('click', this.#onClick);
    this.addEventListener('keydown', this.#onKey);
  }

  /** Its own rows: not those of an accordion inside one of its panels
   *  (EC Ingredients' rows, say). */
  get items() {
    return [...this.querySelectorAll('.ec-acc__item')].filter((item) => this.#owns(item));
  }

  #owns(node) {
    return node.closest('ec-accordion') === this;
  }

  /** Opens or closes a row; returns when its motion has finished. */
  async toggle(item, open = !item.open || item.hasAttribute('data-closing')) {
    const body = item.querySelector(':scope > .ec-acc__body');
    if (!body) return;
    if (open && this.hasAttribute('single')) {
      for (const other of this.items) if (other !== item && other.open) this.toggle(other, false);
    }

    // A closed <details> may still lay its content out (Chrome does), so only
    // trust the measured height while the row is actually showing.
    const from = item.open ? body.getBoundingClientRect().height : 0;
    body.getAnimations().forEach((a) => a.cancel());

    if (open) {
      item.removeAttribute('data-closing');
      item.open = true;
      emit(this, 'ec:accordion:open', { item });
      if (motion.reduced(this)) return;
      const to = body.scrollHeight;
      await motion
        .animate(body, [{ height: `${from}px` }, { height: `${to}px` }], { duration: 'dur-enter', easing: 'out' })
        .finished.catch(() => {});
    } else {
      // The icon flips now; the row stays open until it has finished closing.
      item.toggleAttribute('data-closing', true);
      emit(this, 'ec:accordion:close', { item });
      if (!motion.reduced(this)) {
        const done = await motion
          .animate(body, [{ height: `${from}px` }, { height: '0px' }], { duration: 'dur-exit', easing: 'in-out', fill: 'forwards' })
          .finished.then(
            () => true,
            () => false,
          );
        if (!done) return; // reopened mid-way
      }
      item.open = false;
      item.removeAttribute('data-closing');
      body.getAnimations().forEach((a) => a.cancel());
    }
  }

  #onClick = (event) => {
    const summary = event.target.closest('.ec-acc__summary');
    if (!summary || !this.#owns(summary)) return;
    event.preventDefault();
    this.toggle(summary.closest('.ec-acc__item'));
  };

  #onKey = (event) => {
    const summary = event.target.closest('.ec-acc__summary');
    if (!summary || !this.#owns(summary)) return;
    const all = this.items.map((i) => i.querySelector('.ec-acc__summary'));
    const i = all.indexOf(summary);
    const target = { ArrowDown: all[i + 1], ArrowUp: all[i - 1], Home: all[0], End: all[all.length - 1] }[event.key];
    if (!target) return;
    event.preventDefault();
    target.focus();
  };
}

define('ec-accordion', EcAccordion);
export default EcAccordion;
