import { define, emit, motion, roll, dir } from './ec-core.js';

/**
 * <ec-product-gallery>
 * Slides in a native scroll-snap track, so swiping is the browser's own
 * scrolling (smooth on any phone). This adds: which slide is current, a
 * rolling counter, thumbnails with one gliding ring, arrows, arrow keys,
 * zoom that follows the pointer on desktop, and jumping to the image of the
 * variant picked in the same section.
 */
class EcProductGallery extends HTMLElement {
  #index = 0;
  #observer = null;
  #resize = null;
  #scope = null;
  #zoomFrame = 0;
  #boxIndex = 0;
  #boxOpener = null;
  #boxClosing = null;

  connectedCallback() {
    this.viewport = this.querySelector('.ec-pg__viewport');
    this.track = this.querySelector('.ec-pg__track');
    this.slides = [...this.querySelectorAll('.ec-pg__slide')];
    this.thumbs = [...this.querySelectorAll('.ec-pg__thumb')];
    this.indicator = this.querySelector('.ec-pg__indicator');
    this.counter = this.querySelector('.ec-pg__count');
    if (!this.track || this.slides.length === 0) return;

    // Start on the selected variant's image (Liquid marks it), without motion.
    this.#index = Math.min(this.slides.length - 1, Number(this.dataset.start) || 0);
    if (this.#index > 0) this.track.scrollLeft = this.slides[this.#index].offsetLeft - this.track.offsetLeft;

    // Which slide is mostly in view is the current one.
    this.#observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) this.#setIndex(this.slides.indexOf(entry.target), true);
        }
      },
      { root: this.track, threshold: 0.6 },
    );
    this.slides.forEach((slide) => this.#observer.observe(slide));

    this.addEventListener('click', this.#onClick);
    this.viewport.addEventListener('keydown', this.#onKey);
    this.#scope = this.closest('[data-ec-scope]') || this.closest('.shopify-section') || document;
    this.#scope.addEventListener('ec:variant:change', this.#onVariant);

    if (this.hasAttribute('zoom')) {
      this.track.addEventListener('pointermove', this.#onZoomMove);
      this.track.addEventListener('pointerleave', this.#onZoomLeave);
    }

    this.box = this.querySelector('.ec-pg__box');
    if (this.box && this.hasAttribute('lightbox')) {
      this.boxTrack = this.box.querySelector('.ec-pg__box-track');
      this.box.addEventListener('cancel', this.#onBoxCancel);
      this.box.addEventListener('keydown', this.#onBoxKey);
      this.box.addEventListener('wheel', this.#onBoxWheel, { passive: false });
      this.boxTrack.addEventListener('scroll', this.#onBoxScroll, { passive: true });
      this.boxTrack.addEventListener('pointerdown', this.#onBoxDown);
    }

    this.#placeIndicator(false);
    this.#resize = new ResizeObserver(() => this.#placeIndicator(false));
    this.#resize.observe(this);
    this.toggleAttribute('data-ready', true);
  }

  disconnectedCallback() {
    this.#observer?.disconnect();
    this.#resize?.disconnect();
    this.#scope?.removeEventListener('ec:variant:change', this.#onVariant);
  }

  get index() {
    return this.#index;
  }

  /** Scrolls to a slide. Smooth unless reduced motion. */
  goTo(i, { smooth = true } = {}) {
    const index = Math.max(0, Math.min(this.slides.length - 1, i));
    const slide = this.slides[index];
    this.track.scrollTo({ left: slide.offsetLeft - this.track.offsetLeft, behavior: smooth && !motion.reduced(this) ? 'smooth' : 'instant' });
    this.#setIndex(index, smooth);
  }

  #setIndex(i, animate) {
    if (i < 0 || i === this.#index) return;
    const previous = this.#index;
    this.#index = i;
    this.slides.forEach((s, n) => s.toggleAttribute('data-current', n === i));
    this.thumbs.forEach((t, n) => t.setAttribute('aria-current', String(n === i)));
    if (this.counter) animate ? roll(this.counter, String(i + 1), { direction: i > previous ? 1 : -1 }) : (this.counter.textContent = String(i + 1));
    this.#placeIndicator(animate);
    this.querySelector('.ec-pg__arrow[data-dir="-1"]')?.toggleAttribute('disabled', i === 0);
    this.querySelector('.ec-pg__arrow[data-dir="1"]')?.toggleAttribute('disabled', i === this.slides.length - 1);
    // Keep the current thumbnail in view in a long strip. Only the strip
    // scrolls: scrollIntoView would scroll the page too, and jump it down
    // whenever the strip sits near the bottom of the screen.
    const thumb = this.thumbs[i];
    const strip = thumb?.parentElement;
    if (strip && strip.scrollWidth > strip.clientWidth) {
      const s = strip.getBoundingClientRect();
      const t = thumb.getBoundingClientRect();
      const by = t.left < s.left ? t.left - s.left : t.right > s.right ? t.right - s.right : 0;
      if (by) strip.scrollBy({ left: by, behavior: animate && !motion.reduced(this) ? 'smooth' : 'instant' });
    }
    emit(this, 'ec:gallery:change', { index: i, mediaId: this.slides[i].dataset.mediaId });
  }

  /** One ring glides to the current thumbnail. */
  #placeIndicator(animate) {
    const thumb = this.thumbs[this.#index];
    if (!this.indicator || !thumb) return;
    const glide = animate && !motion.reduced(this) && this.indicator.style.opacity === '1';
    this.indicator.style.transition = glide ? '' : 'none';
    this.indicator.style.width = `${thumb.offsetWidth}px`;
    this.indicator.style.height = `${thumb.offsetHeight}px`;
    this.indicator.style.transform = `translate(${thumb.offsetLeft}px, ${thumb.offsetTop}px)`;
    this.indicator.style.opacity = '1';
    if (!glide) {
      this.indicator.getBoundingClientRect();
      this.indicator.style.transition = '';
    }
  }

  #onClick = (event) => {
    const thumb = event.target.closest('.ec-pg__thumb');
    if (thumb) return this.goTo(this.thumbs.indexOf(thumb));
    const arrow = event.target.closest('.ec-pg__arrow');
    if (arrow) return this.goTo(this.#index + Number(arrow.dataset.dir));
    if (!this.box || !this.hasAttribute('lightbox')) return;

    if (this.box.contains(event.target)) {
      const step = event.target.closest('.ec-pg__box-arrow');
      if (step) return this.#boxGo(this.#boxIndex + Number(step.dataset.dir));
      // The close button, or anywhere that isn't the photo
      if (event.target.closest('[data-ec-pg-close]') || (!event.target.closest('img') && !this.#dragged)) this.closeFullScreen();
      return;
    }
    const opener = event.target.closest('[data-ec-pg-open]');
    if (opener) return this.openFullScreen(this.#index, opener);
    const slide = event.target.closest('.ec-pg__slide');
    if (slide) this.openFullScreen(this.slides.indexOf(slide), this.viewport);
  };

  #onKey = (event) => {
    const step = { ArrowLeft: -dir(this), ArrowRight: dir(this) }[event.key];
    if (step) {
      event.preventDefault();
      this.goTo(this.#index + step, { smooth: false }); // keyboard: no animation
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      this.goTo(event.key === 'Home' ? 0 : this.slides.length - 1, { smooth: false });
    } else if (event.key === 'Enter' && event.target === this.viewport && this.box && this.hasAttribute('lightbox')) {
      event.preventDefault();
      this.openFullScreen(this.#index, this.viewport);
    }
  };

  #onVariant = (event) => {
    const id = event.detail?.variant?.media?.id;
    if (!id) return;
    const i = this.slides.findIndex((s) => s.dataset.mediaId === String(id));
    if (i >= 0 && i !== this.#index) this.goTo(i);
  };

  /* ------------------------------------------------------- full screen */

  #dragged = false;

  get isFullScreen() {
    return Boolean(this.box?.open) && !this.#boxClosing;
  }

  /** The signature moment: the photo lifts off the page and grows to fill
   *  the screen, starting from exactly where and how it was showing. */
  openFullScreen(i = this.#index, opener = document.activeElement) {
    if (!this.box || this.box.open) return;
    const index = Math.max(0, Math.min(this.slides.length - 1, i));
    this.#boxOpener = opener;
    this.#fillBox();
    // Measure the photo on the page before anything changes.
    const start = this.#onPage(index);
    this.#onZoomLeave();

    this.box.showModal();
    this.toggleAttribute('data-full-screen', true);
    this.#boxIndex = index;
    this.boxTrack.scrollTo({ left: this.#boxLeft(index), behavior: 'instant' });
    this.#boxSync(false);
    this.slides.forEach((s, n) => s.toggleAttribute('data-lifted', n === index));
    this.box.querySelector('[data-ec-pg-close]')?.focus({ preventScroll: true });

    const photo = this.#boxPhoto(index);
    const duration = motion.reduced(this) ? 1 : motion.duration(this, 420);
    const easing = motion.easing(this, 'out');
    photo.animate([this.#lifted(photo, start), { transform: 'none', clipPath: `inset(0 round ${this.#radius(photo)}px)` }], { duration, easing });
    this.box.querySelector('.ec-pg__box-scrim').animate([{ opacity: 0 }, { opacity: 1 }], { duration: duration * 0.8, easing });
    this.box.querySelector('.ec-pg__box-ui').animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration, easing });
    // Sharper once it has settled; the 1200px copy is already on screen.
    setTimeout(() => {
      for (const img of this.boxTrack.querySelectorAll('img[data-full]')) {
        img.src = img.dataset.full;
        img.removeAttribute('data-full');
      }
    }, duration + 50);
    emit(this, 'ec:gallery:open', { index });
  }

  /** Puts the photo back where it lives on the page. */
  closeFullScreen() {
    if (!this.box?.open || this.#boxClosing) return this.#boxClosing;
    this.#onBoxScroll(); // in case a swipe has only just ended
    const index = this.#boxIndex;
    // The page's gallery follows what was being looked at, without motion.
    if (index !== this.#index) this.goTo(index, { smooth: false });
    this.slides.forEach((s, n) => s.toggleAttribute('data-lifted', n === index));

    const photo = this.#boxPhoto(index);
    const scrim = this.box.querySelector('.ec-pg__box-scrim');
    const ui = this.box.querySelector('.ec-pg__box-ui');
    const now = getComputedStyle(photo).transform;
    const duration = motion.reduced(this) ? 1 : motion.duration(this, 300);
    const easing = motion.easing(this, 'out');
    photo.getAnimations().forEach((a) => a.cancel());
    const options = { duration, easing, fill: 'forwards' };
    const back = photo.animate(
      [{ transform: now === 'none' ? 'translate(0, 0)' : now, clipPath: `inset(0 round ${this.#radius(photo)}px)` }, this.#lifted(photo, this.#onPage(index))],
      options,
    );
    scrim.animate([{ opacity: getComputedStyle(scrim).opacity }, { opacity: 0 }], options);
    ui.animate([{ opacity: 1 }, { opacity: 0 }], { ...options, duration: duration * 0.4 });

    this.#boxClosing = back.finished
      .catch(() => {})
      .then(() => {
        this.box.close();
        this.removeAttribute('data-full-screen');
        this.slides.forEach((s) => s.removeAttribute('data-lifted'));
        for (const el of [photo, scrim, ui]) el.getAnimations().forEach((a) => a.cancel());
        scrim.style.opacity = '';
        photo.style.transform = '';
        this.#boxClosing = null;
        if (this.#boxOpener?.isConnected) this.#boxOpener.focus({ preventScroll: true });
        emit(this, 'ec:gallery:close', { index });
      });
    return this.#boxClosing;
  }

  /** The full-screen slides are copies of the page's, made on first use. */
  #fillBox() {
    if (this.boxTrack.children.length) return;
    for (const slide of this.slides) {
      const source = slide.querySelector('img');
      const li = document.createElement('li');
      li.className = 'ec-pg__box-slide';
      const img = document.createElement('img');
      img.src = source.currentSrc || source.src;
      img.alt = source.alt;
      img.width = source.naturalWidth || Number(source.getAttribute('width')) || 1200;
      img.height = source.naturalHeight || Number(source.getAttribute('height')) || 1500;
      img.draggable = false;
      if (source.dataset.full) img.dataset.full = source.dataset.full;
      li.append(img);
      this.boxTrack.append(li);
    }
  }

  #boxPhoto(index) {
    return this.boxTrack.children[index]?.querySelector('img');
  }

  #radius(photo) {
    return parseFloat(getComputedStyle(photo).borderTopLeftRadius) || 0;
  }

  /** Where slide `index` shows on the page: the frame it is seen through,
   *  the whole picture's box (it may be cropped by the frame, or zoomed),
   *  and the frame's corner radius. */
  #onPage(index) {
    const frame = this.viewport.getBoundingClientRect();
    const img = this.slides[index].querySelector('img');
    const w = img.naturalWidth || Number(img.getAttribute('width')) || frame.width;
    const h = img.naturalHeight || Number(img.getAttribute('height')) || frame.height;
    const cover = getComputedStyle(img).objectFit !== 'contain';
    let k = cover ? Math.max(frame.width / w, frame.height / h) : Math.min(frame.width / w, frame.height / h);
    let cx = frame.left + frame.width / 2;
    let cy = frame.top + frame.height / 2;
    // Zoomed on hover: the picture is bigger, about the point under the pointer.
    const zoom = index === this.#index ? parseFloat(getComputedStyle(img).scale) || 1 : 1;
    if (zoom !== 1) {
      const slide = this.slides[index];
      const px = frame.left + (parseFloat(slide.style.getPropertyValue('--zoom-x')) || 50) / 100 * frame.width;
      const py = frame.top + (parseFloat(slide.style.getPropertyValue('--zoom-y')) || 50) / 100 * frame.height;
      cx = px + (cx - px) * zoom;
      cy = py + (cy - py) * zoom;
      k *= zoom;
    }
    return {
      frame,
      picture: { left: cx - (w * k) / 2, top: cy - (h * k) / 2, width: w * k, height: h * k },
      radius: parseFloat(getComputedStyle(this.viewport).borderTopLeftRadius) || 0,
    };
  }

  /** The keyframe that makes a full-screen photo look exactly like the one
   *  on the page: moved and scaled onto it, and clipped to the frame. */
  #lifted(photo, { frame, picture, radius }) {
    // The photo's resting box, without whatever transform it has right now.
    const slide = photo.parentElement.getBoundingClientRect();
    // It sits in the middle of its slide (the slide's padding is even).
    const width = photo.offsetWidth;
    const height = photo.offsetHeight;
    const to = { left: slide.left + (slide.width - width) / 2, top: slide.top + (slide.height - height) / 2, width, height };
    const k = picture.width / to.width;
    const { transform, radius: r } = liftFrames(picture, to, k, radius);
    const inset = [
      (frame.top - picture.top) / k,
      (picture.left + picture.width - frame.right) / k,
      (picture.top + picture.height - frame.bottom) / k,
      (frame.left - picture.left) / k,
    ].map((v) => `${Math.max(0, v).toFixed(2)}px`);
    return { transform, clipPath: `inset(${inset.join(' ')} round ${r.toFixed(2)}px)` };
  }

  #boxLeft(index) {
    return this.boxTrack.children[index].offsetLeft - this.boxTrack.offsetLeft;
  }

  #boxGo(i, { smooth = true } = {}) {
    const index = Math.max(0, Math.min(this.slides.length - 1, i));
    this.boxTrack.scrollTo({ left: this.#boxLeft(index), behavior: smooth && !motion.reduced(this) ? 'smooth' : 'instant' });
  }

  #boxSync(animate) {
    const i = this.#boxIndex;
    const count = this.box.querySelector('.ec-pg__box-count');
    if (count) animate ? roll(count, String(i + 1)) : (count.textContent = String(i + 1));
    this.box.querySelector('.ec-pg__box-arrow[data-dir="-1"]')?.toggleAttribute('disabled', i === 0);
    this.box.querySelector('.ec-pg__box-arrow[data-dir="1"]')?.toggleAttribute('disabled', i === this.slides.length - 1);
  }

  #onBoxScroll = () => {
    const width = this.boxTrack.clientWidth || 1;
    const i = Math.max(0, Math.min(this.slides.length - 1, Math.round(Math.abs(this.boxTrack.scrollLeft) / width)));
    if (i === this.#boxIndex) return;
    this.#boxIndex = i;
    this.#boxSync(true);
  };

  #onBoxCancel = (event) => {
    event.preventDefault(); // Escape: put the photo back instead of vanishing
    this.closeFullScreen();
  };

  #onBoxKey = (event) => {
    const step = { ArrowLeft: -dir(this), ArrowRight: dir(this) }[event.key];
    if (!step) return;
    event.preventDefault();
    this.#boxGo(this.#boxIndex + step, { smooth: false });
  };

  // The page behind must not scroll: the photo has to land where it left.
  #onBoxWheel = (event) => {
    if (Math.abs(event.deltaY) >= Math.abs(event.deltaX)) event.preventDefault();
  };

  /** Drag the photo down (or up) to throw it back to the page. */
  #onBoxDown = (event) => {
    const photo = event.target.closest('img');
    if (!photo || this.#boxClosing || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const scrim = this.box.querySelector('.ec-pg__box-scrim');
    const startX = event.clientX;
    const startY = event.clientY;
    let dy = 0;
    let dragging = false;
    this.#dragged = false;
    const move = (e) => {
      const x = e.clientX - startX;
      dy = e.clientY - startY;
      if (!dragging) {
        if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(x)) return;
        dragging = true;
        this.#dragged = true;
        this.box.toggleAttribute('data-dragging', true);
        photo.getAnimations().forEach((a) => a.cancel());
        try {
          this.boxTrack.setPointerCapture(e.pointerId);
        } catch {}
      }
      const far = Math.min(1, Math.abs(dy) / 400);
      photo.style.transform = `translate(0, ${dy}px) scale(${1 - far * 0.15})`;
      scrim.style.opacity = String(1 - far * 0.7);
    };
    const end = () => {
      this.boxTrack.removeEventListener('pointermove', move);
      this.boxTrack.removeEventListener('pointerup', end);
      this.boxTrack.removeEventListener('pointercancel', end);
      if (!dragging) return;
      this.box.removeAttribute('data-dragging');
      // A click follows a mouse drag; let it pass without closing twice.
      setTimeout(() => (this.#dragged = false), 0);
      if (Math.abs(dy) > 90) return void this.closeFullScreen();
      const from = photo.style.transform;
      photo.style.transform = '';
      scrim.style.opacity = '';
      if (motion.reduced(this)) return;
      photo.animate([{ transform: from }, { transform: 'translate(0, 0) scale(1)' }], { duration: motion.duration(this, 'dur-enter'), easing: motion.easing(this, 'spring') });
    };
    this.boxTrack.addEventListener('pointermove', move);
    this.boxTrack.addEventListener('pointerup', end);
    this.boxTrack.addEventListener('pointercancel', end);
  };

  /* -------------------------------------------------------------- zoom */

  #onZoomMove = (event) => {
    if (event.pointerType !== 'mouse') return;
    const slide = event.target.closest('.ec-pg__slide');
    if (!slide) return;
    cancelAnimationFrame(this.#zoomFrame);
    this.#zoomFrame = requestAnimationFrame(() => {
      const r = slide.getBoundingClientRect();
      slide.style.setProperty('--zoom-x', `${(((event.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      slide.style.setProperty('--zoom-y', `${(((event.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      if (!slide.hasAttribute('data-zoom')) {
        this.slides.forEach((s) => s.removeAttribute('data-zoom'));
        slide.toggleAttribute('data-zoom', true);
      }
    });
  };

  #onZoomLeave = () => {
    cancelAnimationFrame(this.#zoomFrame);
    this.slides.forEach((s) => s.removeAttribute('data-zoom'));
  };
}

/** The page's distances are measured in the photo's own pixels once it is
 *  scaled, so everything about the start of the lift is divided by `k`. */
function liftFrames(from, to, k, radius) {
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  return { transform: `translate(${x}px, ${y}px) scale(${k})`, radius: radius / k };
}

define('ec-product-gallery', EcProductGallery);
export default EcProductGallery;
