import { define, emit, motion } from './ec-core.js';

/**
 * <ec-quick-view>
 * One window for the whole page. Anything with data-ec-quick-view="{product
 * url}" opens it: the product's quick view section is fetched (with a busy
 * state on the trigger only if that takes over 150ms), then the window opens
 * with the library's gallery, picker, price, stepper and add to cart, which
 * follow each other as on a product page. After a successful add the window
 * closes and the cart drawer takes over. Focus returns to the trigger.
 */
class EcQuickView extends HTMLElement {
  #opener = null;
  #request = 0;
  #cache = new Map();
  #from = null; // the card photo this window opened out of, if any
  #closing = null;

  connectedCallback() {
    this.dialog = this.querySelector('.ec-qv__dialog');
    document.addEventListener('click', this.#onTrigger);
    this.addEventListener('click', this.#onClick);
    this.dialog?.addEventListener('cancel', this.#onCancel);
    this.addEventListener('ec:add:success', this.#onAdded);
  }

  disconnectedCallback() {
    document.removeEventListener('click', this.#onTrigger);
    this.removeEventListener('click', this.#onClick);
    this.dialog?.removeEventListener('cancel', this.#onCancel);
    this.removeEventListener('ec:add:success', this.#onAdded);
  }

  #onClick = (event) => {
    if (event.target.closest('[data-ec-qv-close]')) this.close();
  };

  // Escape runs the closing animation instead of the dialog's instant close.
  #onCancel = (event) => {
    event.preventDefault();
    this.close();
  };

  #onAdded = () => this.close({ returnFocus: false });

  #onTrigger = (event) => {
    const trigger = event.target.closest('[data-ec-quick-view]');
    if (!trigger || this.contains(trigger)) return;
    // Let shoppers open the product page in a new tab as usual.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) return;
    event.preventDefault();
    this.open(trigger.dataset.ecQuickView || trigger.getAttribute('href'), trigger);
  };

  async open(productUrl, opener = document.activeElement) {
    if (!productUrl || !this.dialog) return;
    const request = ++this.#request;
    this.#opener = opener;
    const slow = setTimeout(() => opener?.setAttribute?.('aria-busy', 'true'), 150);
    try {
      let html = this.#cache.get(productUrl);
      if (!html) {
        const url = new URL(productUrl, location.href);
        url.search = '';
        url.searchParams.set('section_id', 'ec-quick-view-content');
        const variant = new URL(productUrl, location.href).searchParams.get('variant');
        if (variant) url.searchParams.set('variant', variant);
        const res = await fetch(url);
        if (!res.ok) throw new Error(String(res.status));
        html = await res.text();
        this.#cache.set(productUrl, html);
      }
      if (request !== this.#request) return;
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const product = doc.querySelector('.ec-qv__product');
      if (!product) throw new Error('empty');
      // In a window, choosing a variant shouldn't rewrite the page's URL.
      product.querySelectorAll('ec-variant-picker').forEach((p) => p.removeAttribute('update-url'));
      const scripts = [...doc.querySelectorAll('script[type="module"][src]')].map((s) => s.getAttribute('src'));
      const content = this.querySelector('[data-ec-qv-content]');
      content.replaceChildren(document.importNode(product, true));
      // Stylesheets the components need, once.
      for (const link of doc.querySelectorAll('link[rel="stylesheet"]')) {
        const href = link.getAttribute('href');
        if (![...document.styleSheets].some((s) => s.href && new URL(s.href).pathname === new URL(href, location.href).pathname)) document.head.append(link.cloneNode());
      }
      await Promise.all([...new Set(scripts)].map((src) => import(new URL(src, location.href).href).catch(() => {})));
      this.dialog.setAttribute('aria-labelledby', 'ec-qv-title');
      this.#show();
      emit(this, 'ec:quick-view:open', { url: productUrl });
    } catch {
      // Couldn't load: go to the product page instead.
      location.href = productUrl;
    } finally {
      clearTimeout(slow);
      opener?.removeAttribute?.('aria-busy');
    }
  }

  /** The signature moment: the window opens out of the card. The card's
   *  photo lifts off the page and flies into the window's gallery, growing
   *  as it goes, while the window grows from the same spot behind it. */
  #show() {
    if (this.dialog.open) return;
    // Hiding the scrollbar would widen the page; keep its space, unless the
    // theme already reserves it (scrollbar-gutter: stable).
    const reserved = getComputedStyle(document.documentElement).scrollbarGutter.includes('stable');
    const scrollbar = reserved ? 0 : innerWidth - document.documentElement.clientWidth;
    document.documentElement.style.overflow = 'hidden';
    if (scrollbar) document.documentElement.style.paddingRight = `${scrollbar}px`;
    this.dialog.showModal();
    if (motion.reduced(this)) return;

    const panel = this.querySelector('.ec-qv__panel');
    const opener = this.#opener;
    const photo = opener?.closest?.('.ec-pc')?.querySelector('.ec-pc__media > .ec-pc__link img') || null;
    const origin = (photo || opener)?.getBoundingClientRect?.();
    // Measured before the panel moves, so the photo knows where to land.
    const box = panel.getBoundingClientRect();
    const grows = origin?.width ? `${origin.left + origin.width / 2 - box.left}px ${origin.top + origin.height / 2 - box.top}px` : '50% 50%';
    panel.style.transformOrigin = grows;

    // The flight is set up first: it measures the gallery where it rests.
    this.#from = null;
    const gallery = this.querySelector('[data-ec-qv-content] ec-product-gallery');
    const frame = gallery?.querySelector('.ec-pg__viewport');
    // Only when the window opens on the same photo the card shows.
    if (photo && frame && !(Number(gallery.dataset.start) > 0)) {
      this.#from = photo;
      this.#fly(photo, frame, { back: false });
    }

    motion.animate(panel, [{ opacity: 0, transform: origin?.width ? 'scale(0.9)' : 'translateY(12px) scale(0.985)' }, { opacity: 1, transform: 'none' }], { duration: 'dur-panel', easing: 'out' });
    motion.animate(this.querySelector('.ec-qv__scrim'), [{ opacity: 0 }, { opacity: 1 }], { duration: 'dur-enter', easing: 'out' });
  }

  /** Flies a copy of the card's photo between the card and the window's
   *  gallery. The copy is as big as the gallery frame; at the card end it is
   *  scaled down onto the card and clipped to the card's shape. */
  #fly(photo, frame, { back }) {
    const card = photo.closest('.ec-pc__media') || photo;
    const a = card.getBoundingClientRect();
    const b = frame.getBoundingClientRect();
    if (!a.width || !b.width) return Promise.resolve();
    const k = Math.max(a.width / b.width, a.height / b.height);
    const x = a.left + a.width / 2 - (b.left + b.width / 2);
    const y = a.top + a.height / 2 - (b.top + b.height / 2);
    const radius = (el) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const onCard = {
      transform: `translate(${x}px, ${y}px) scale(${k})`,
      clipPath: `inset(${Math.max(0, (b.height - a.height / k) / 2).toFixed(2)}px ${Math.max(0, (b.width - a.width / k) / 2).toFixed(2)}px round ${(radius(card) / k).toFixed(2)}px)`,
    };
    const inWindow = { transform: 'translate(0, 0) scale(1)', clipPath: `inset(0px 0px round ${radius(frame)}px)` };

    const flyer = document.createElement('span');
    flyer.className = 'ec-qv__flyer';
    flyer.setAttribute('aria-hidden', 'true');
    flyer.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`;
    const copy = photo.cloneNode();
    copy.removeAttribute('loading');
    copy.removeAttribute('style');
    flyer.append(copy);
    this.dialog.append(flyer);
    // One photo, in one place at a time.
    photo.style.visibility = 'hidden';
    frame.style.visibility = 'hidden';

    const flight = flyer.animate(back ? [inWindow, onCard] : [onCard, inWindow], {
      duration: motion.duration(this, back ? 300 : 420),
      easing: motion.easing(this, 'out'),
      fill: 'both',
    });
    const done = () => {
      flyer.remove();
      frame.style.visibility = '';
      if (back) photo.style.visibility = '';
    };
    return flight.finished.then(done, done);
  }

  async close({ returnFocus = true } = {}) {
    if (!this.dialog?.open || this.#closing) return this.#closing;
    const photo = this.#from;
    this.#from = null;
    if (!motion.reduced(this)) {
      const gallery = this.querySelector('[data-ec-qv-content] ec-product-gallery');
      const frame = gallery?.querySelector('.ec-pg__viewport');
      // Closed by hand, still on the photo it opened with: the photo goes
      // back to its card. After an add, the cart drawer has the stage.
      const returns = returnFocus && photo?.isConnected && frame && gallery.index === 0 && !gallery.isFullScreen;
      const shrink = returns ? 'scale(0.94)' : 'translateY(8px)';
      this.#closing = Promise.all([
        returns ? this.#fly(photo, frame, { back: true }) : null,
        motion.animate(this.querySelector('.ec-qv__panel'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: shrink }], { duration: 'dur-exit', easing: 'in', fill: 'forwards' }).finished,
        motion.animate(this.querySelector('.ec-qv__scrim'), [{ opacity: 1 }, { opacity: 0 }], { duration: returns ? 300 : 'dur-exit', easing: 'in', fill: 'forwards' }).finished,
      ]).catch(() => {});
      await this.#closing;
      this.#closing = null;
    }
    if (photo) photo.style.visibility = '';
    this.querySelectorAll('.ec-qv__flyer').forEach((el) => el.remove());
    this.dialog.close();
    this.querySelectorAll('.ec-qv__panel, .ec-qv__scrim').forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    document.documentElement.style.overflow = '';
    document.documentElement.style.paddingRight = '';
    if (returnFocus) this.#opener?.focus?.({ preventScroll: true });
    emit(this, 'ec:quick-view:close');
  }
}

define('ec-quick-view', EcQuickView);
export default EcQuickView;
