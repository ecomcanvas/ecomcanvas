import { define, dir, motion, announce } from './ec-core.js';

/**
 * <ec-testimonials>
 * Pile: one quote on top of a small pile of cards. Next, the arrow keys, a
 * swipe or a drag takes the top card off and puts it at the back; Previous
 * brings the back one to the top. Every card keeps its place in the list, so
 * screen readers read them all in order; only where each sits changes.
 *
 * Each card has a rank (0 is the top). The stylesheet turns the rank into
 * where it rests and eases it there; the trip off the pile and round to the
 * back is a separate animation on `transform`, added to that. So pressing
 * again in mid-flight, or taking hold of a card, needs nothing to be undone:
 * the ranks move on and the cards carry on from where they are.
 *
 * Row: a native scroll-snap row. The arrows scroll one card at a time and
 * grey out at either end; when every card fits, they're hidden.
 */
const TAKE = 80; // px a drag must go to take the card off
const FLICK = 0.45; // px/ms that does it sooner

class EcTestimonials extends HTMLElement {
  #frame = 0;
  #top = 0;
  #drag = null;
  #trips = new Map();

  connectedCallback() {
    this.track = this.querySelector('.ec-tm__track');
    if (!this.track) return;
    this.#top = 0;
    this.cards = [...this.track.querySelectorAll('.ec-tm__card')];
    this.addEventListener('click', this.#onClick);
    if (this.pile) {
      this.track.addEventListener('keydown', this.#onKey);
      this.track.addEventListener('pointerdown', this.#onDown);
      this.#rank();
      return;
    }
    this.track.addEventListener('scroll', this.#onScroll, { passive: true });
    this.resizeObserver = new ResizeObserver(() => this.#sync());
    this.resizeObserver.observe(this.track);
    this.#sync();
  }

  disconnectedCallback() {
    this.resizeObserver?.disconnect();
    cancelAnimationFrame(this.#frame);
    for (const trip of [...this.#trips.values()]) trip.cancel();
    this.#release();
  }

  get pile() {
    return this.dataset.layout === 'pile';
  }
  /** Index of the quote on top (pile). */
  get current() {
    return this.#top;
  }

  /** Move by one card (1 or -1). */
  step(by) {
    if (this.pile) return this.#turn(by);
    const card = this.track.querySelector('.ec-tm__card');
    if (!card) return;
    const gap = parseFloat(getComputedStyle(this.track).columnGap) || 0;
    this.track.scrollBy({ left: by * dir(this) * (card.offsetWidth + gap), behavior: motion.reduced(this) ? 'auto' : 'smooth' });
  }

  /** Put quote `index` on top, at once (pile). */
  show(index) {
    this.#top = ((index % this.cards.length) + this.cards.length) % this.cards.length;
    this.#still(() => this.#rank());
  }

  #onClick = (event) => {
    const arrow = event.target.closest('.ec-tm__arrow');
    if (!arrow || arrow.getAttribute('aria-disabled') === 'true') return;
    this.step(Number(arrow.dataset.dir));
    if (this.pile) this.#say();
  };

  /* ----------------------------------------------------------------- pile */

  #rank() {
    const n = this.cards.length;
    this.cards.forEach((card, i) => {
      const rank = (i - this.#top + n) % n;
      // Past the third, every card lies under the pile in the third's place.
      card.dataset.rank = Math.min(rank, 3);
      if (!this.#trips.has(card)) card.style.zIndex = n - rank;
    });
    const count = this.querySelector('[data-ec-tm-now]');
    if (count) count.textContent = this.#top + 1;
  }

  /** Change ranks with nothing easing: keys are fast, and the pile keeps up. */
  #still(change) {
    for (const trip of [...this.#trips.values()]) trip.cancel();
    this.track.toggleAttribute('data-still', true);
    change();
    this.track.offsetWidth;
    this.track.removeAttribute('data-still');
  }

  #turn(direction, { from = 0, side } = {}) {
    const n = this.cards.length;
    if (n < 2) return;
    const leaving = this.cards[direction > 0 ? this.#top : (this.#top - 1 + n) % n];
    this.#top = (this.#top + direction + n) % n;
    if (motion.reduced(this)) {
      leaving.style.transform = '';
      this.#rank();
      return;
    }
    this.#trip(leaving, direction, { from, side });
    this.#rank();
  }

  // Off the pile and round: out to the side, then home under it (or, going
  // back, out from under it and home on top).
  #trip(card, direction, { from, side }) {
    side ??= dir(this);
    // Picks up from wherever the finger, or an unfinished trip, has it.
    const now = getComputedStyle(card).transform;
    const last = this.#trips.get(card);
    const start = now === 'none' ? 'translate(0px, 0px) rotate(0deg) scale(1)' : now;
    last?.cancel();
    card.style.transform = '';
    const over = direction < 0; // where it ends up
    const width = card.offsetWidth;
    const reach = Math.max(Math.min(width * 0.78, 460), Math.abs(from) + 24);
    const home = { transform: 'translate(0px, 0px) rotate(0deg) scale(1)' };
    // Called back before it had changed places: it just turns round.
    const round = last && last.over === over;
    // A card already part of the way out has less far to go.
    const lead = round ? 0 : 0.44 * (1 - Math.min(Math.abs(from) / reach, 1) * 0.5);
    // Not motion.animate: its easing would run over the whole trip, and each
    // leg has its own.
    const trip = card.animate(
      round
        ? [{ transform: start, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }, home]
        : [
            { transform: start, easing: 'cubic-bezier(0.35, 0, 0.45, 1)' },
            { transform: `translate(${side * reach}px, 12px) rotate(${side * 5}deg) scale(0.97)`, offset: lead, easing: 'cubic-bezier(0.35, 0, 0.15, 1)' },
            home,
          ],
      { duration: motion.duration(card, round ? 'dur-panel' : 480) },
    );
    const flight = {
      over: round ? over : !over,
      cancel: () => {
        clearTimeout(flight.timer);
        this.#trips.delete(card);
        trip.cancel();
      },
    };
    this.#trips.set(card, flight);
    const n = this.cards.length;
    const place = () => (card.style.zIndex = flight.over ? n + 1 : 0);
    place();
    // It changes places in the pile at the far end, where it's clearest of it.
    if (!round) {
      flight.timer = setTimeout(() => {
        flight.over = over;
        place();
      }, trip.effect.getTiming().duration * lead);
    }
    trip.finished
      .then(() => {
        this.#trips.delete(card);
        this.#rank();
      })
      .catch(() => {});
  }

  #say() {
    const card = this.cards[this.#top];
    const text = [card.querySelector('.ec-tm__quote'), card.querySelector('.ec-tm__author')].map((el) => el?.textContent.trim()).filter(Boolean).join(', ');
    announce(`${this.#top + 1} / ${this.cards.length}. ${text}`);
  }

  #onKey = (event) => {
    const ltr = dir(this);
    const by = { ArrowRight: ltr, ArrowLeft: -ltr }[event.key];
    if (!by || event.altKey || event.ctrlKey || event.metaKey || event.target !== this.track) return;
    event.preventDefault();
    this.show(this.#top + by);
    this.#say();
  };

  /* ----------------------------------------------------------------- drag */

  #onDown = (event) => {
    if (event.button || !event.isPrimary || this.cards.length < 2) return;
    const card = event.target.closest('.ec-tm__card');
    if (card !== this.cards[this.#top]) return;
    // Caught on its way back to the top: hold it where it is.
    const at = new DOMMatrixReadOnly(getComputedStyle(card).transform).m41;
    this.#drag = { card, id: event.pointerId, x: event.clientX, y: event.clientY, base: at, dx: at, moves: [], on: false };
    this.track.addEventListener('pointermove', this.#onMove);
    this.track.addEventListener('pointerup', this.#onUp);
    this.track.addEventListener('pointercancel', this.#onCancel);
  };

  #onMove = (event) => {
    const drag = this.#drag;
    if (!drag || event.pointerId !== drag.id) return;
    const x = event.clientX - drag.x;
    if (!drag.on) {
      if (Math.abs(x) < 6 || Math.abs(x) < Math.abs(event.clientY - drag.y)) return;
      drag.on = true;
      drag.card.getAnimations().forEach((a) => a.id === 'ec-tm-home' && a.cancel());
      this.#trips.get(drag.card)?.cancel();
      this.track.setPointerCapture(drag.id);
      this.track.setAttribute('data-dragging', '');
      getSelection()?.removeAllRanges();
    }
    drag.dx = drag.base + x;
    drag.moves.push([event.timeStamp, event.clientX]);
    if (drag.moves.length > 5) drag.moves.shift();
    const reach = drag.card.offsetWidth;
    drag.card.style.transform = `translateX(${drag.dx}px) rotate(${(drag.dx / reach) * 6}deg)`;
    // The cards under it come up as it goes.
    this.track.style.setProperty('--ec-tm-lift', Math.min(1, Math.abs(drag.dx) / (reach * 0.6)).toFixed(3));
  };

  #onUp = (event) => {
    const drag = this.#drag;
    if (!drag || event.pointerId !== drag.id) return;
    this.#release();
    if (!drag.on) return;
    const [t0, x0] = drag.moves[0];
    const [t1, x1] = drag.moves.at(-1);
    // A finger that stopped before letting go isn't a flick.
    const speed = event.timeStamp - t1 > 80 ? 0 : (x1 - x0) / Math.max(1, t1 - t0);
    const flicked = Math.abs(speed) > FLICK && Math.sign(speed) === Math.sign(drag.dx);
    if (Math.abs(drag.dx) > TAKE || flicked) {
      this.#turn(1, { from: drag.dx, side: Math.sign(drag.dx) });
      this.#say();
    } else this.#home(drag);
  };

  #onCancel = () => {
    const drag = this.#drag;
    this.#release();
    if (drag?.on) this.#home(drag);
  };

  #home({ card }) {
    const from = card.style.transform;
    card.style.transform = '';
    const back = motion.animate(card, [{ transform: from }, { transform: 'translateX(0px) rotate(0deg)' }], { duration: 'dur-enter', easing: 'spring' });
    back.id = 'ec-tm-home';
  }

  #release() {
    this.#drag = null;
    if (!this.track) return;
    this.track.removeAttribute('data-dragging');
    this.track.style.removeProperty('--ec-tm-lift');
    this.track.removeEventListener('pointermove', this.#onMove);
    this.track.removeEventListener('pointerup', this.#onUp);
    this.track.removeEventListener('pointercancel', this.#onCancel);
  }

  /* ------------------------------------------------------------------ row */

  #onScroll = () => {
    cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(() => this.#sync());
  };

  #sync() {
    const { scrollLeft, scrollWidth, clientWidth } = this.track;
    const max = scrollWidth - clientWidth;
    this.toggleAttribute('data-fits', max <= 1);
    const [prev, next] = this.querySelectorAll('.ec-tm__arrow');
    // Right to left, scrollLeft counts down from 0.
    const at = Math.abs(scrollLeft);
    prev?.setAttribute('aria-disabled', String(at <= 1));
    next?.setAttribute('aria-disabled', String(at >= max - 1));
  }
}

define('ec-testimonials', EcTestimonials);
export default EcTestimonials;
