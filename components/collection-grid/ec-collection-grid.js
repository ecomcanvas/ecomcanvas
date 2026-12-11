import { define, emit, motion, swap, nudge, announce, roll } from './ec-core.js';

/**
 * <ec-collection-grid>
 * Product cards with Load more, Shopify filters and sorting.
 *
 * Load more fetches the next page of this section (Section Rendering API) and
 * appends its cards. Ticking a filter, changing a price or the sort fetches
 * this section with those parameters and swaps the results in; the filter
 * counts update in place, so focus and open groups are never lost. The URL
 * follows, so the view can be shared and survives a reload. On narrow screens
 * the filters open in a sheet. Without JavaScript it's a form and links.
 */
class EcCollectionGrid extends HTMLElement {
  #busy = false;
  #timer = 0;
  #controller = null;
  #opener = null;

  connectedCallback() {
    this.addEventListener('click', this.#onClick);
    this.facets = this.querySelector('.ec-cg__facets');
    this.facets?.addEventListener('submit', this.#onSubmit);
    this.addEventListener('change', this.#onChange);
    this.querySelector('.ec-cg__sheet')?.addEventListener('cancel', this.#onCancel);
  }

  disconnectedCallback() {
    clearTimeout(this.#timer);
    this.#controller?.abort();
  }

  #onSubmit = (event) => {
    event.preventDefault();
    this.#queue(0);
  };

  #onCancel = (event) => {
    event.preventDefault();
    this.closeFilters();
  };

  /* -------------------------------------------------------- filtering */

  /** The query for the current form: filters, price and sort. */
  get query() {
    const params = new URLSearchParams();
    const sort = this.querySelector('.ec-cg__sort-select');
    if (this.facets) {
      for (const [name, value] of new FormData(this.facets)) if (value !== '') params.append(name, value);
      // A price thumb resting at its end isn't a filter.
      for (const range of this.facets.querySelectorAll('ec-range')) {
        for (const input of range.querySelectorAll('input[type="range"]')) {
          const end = input.hasAttribute('data-ec-rng-lo') ? input.min : input.max;
          if (input.name && input.value === end) params.delete(input.name);
        }
      }
    }
    // The sort select belongs to the form via form="…"; FormData includes it
    // only if it's associated, so read it directly to be sure.
    if (sort) {
      params.delete('sort_by');
      if (sort.value && sort.value !== sort.options[0]?.value) params.set('sort_by', sort.value);
    }
    return params.toString();
  }

  #onChange = (event) => {
    const target = event.target;
    if (target.matches('.ec-cg__check')) this.#queue(250);
    else if (target.matches('.ec-cg__sort-select')) this.#queue(0);
    else if (target.closest('.ec-cg__price')) this.#queue(0);
  };

  /** Several quick ticks make one request. */
  #queue(delay) {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.refresh(this.query), delay);
  }

  /** Fetch this section for `query` and show it. */
  async refresh(query = this.query) {
    this.#controller?.abort();
    const controller = (this.#controller = new AbortController());
    this.setAttribute('aria-busy', 'true');
    const slow = setTimeout(() => this.toggleAttribute('data-loading', true), 150);
    try {
      const url = new URL(this.dataset.baseUrl || location.pathname, location.href);
      url.search = query;
      url.searchParams.set('section_id', this.dataset.sectionId);
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(String(res.status));
      const fresh = new DOMParser().parseFromString(await res.text(), 'text/html').querySelector('ec-collection-grid');
      if (!fresh || controller.signal.aborted) return;
      this.#apply(fresh);
      if (this.dataset.updateUrl !== 'false') {
        history.replaceState(history.state, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash}`);
      }
      announce(this.querySelector('.ec-cg__count')?.textContent.trim() || '');
      emit(this, 'ec:collection:filter', { query });
    } catch (error) {
      if (error.name !== 'AbortError') announce('Something went wrong. Please try again.', { assertive: true });
    } finally {
      clearTimeout(slow);
      if (this.#controller === controller) {
        this.removeAttribute('aria-busy');
        this.removeAttribute('data-loading');
      }
    }
  }

  #apply(fresh) {
    this.dataset.total = fresh.dataset.total;

    // Results: cards out quickly, new ones rise in a beat apart.
    const results = this.querySelector('[data-ec-cg-results]');
    const next = fresh.querySelector('[data-ec-cg-results]');
    results.replaceChildren(...[...next.childNodes].map((n) => document.importNode(n, true)));
    for (const src of new Set([...results.querySelectorAll('script[type="module"][src]')].map((s) => s.getAttribute('src')))) {
      import(new URL(src, location.href).href).catch(() => {});
    }
    this.#arrive([...results.querySelectorAll('.ec-pc')], 30);

    // Count, chips, filter badge, sheet button.
    const count = this.querySelector('.ec-cg__count');
    const nextCount = fresh.querySelector('.ec-cg__count')?.textContent.trim();
    if (count && nextCount) roll(count, nextCount);
    this.#replace('.ec-cg__chips', fresh, '.ec-cg__toolbar');
    this.#sync('.ec-cg__filter-count', fresh);
    const done = this.querySelector('.ec-cg__sheet-done .ec-button__label');
    const nextDone = fresh.querySelector('.ec-cg__sheet-done .ec-button__label')?.textContent.trim();
    if (done && nextDone) roll(done, nextDone);

    // Facets: update each control and count in place.
    for (const range of this.querySelectorAll('.ec-cg__facets ec-range')) {
      const other = fresh.querySelector(`#${CSS.escape(range.id)}`);
      if (!other || range.contains(document.activeElement)) continue;
      const [from, to] = [...other.querySelectorAll('input[type="range"]')].map((input) => Number(input.value));
      const [was, wasTo] = range.value || [];
      if (from !== was || to !== wasTo) range.set?.(from, to);
    }
    for (const input of this.querySelectorAll('.ec-cg__facets input')) {
      if (!input.id) continue;
      const other = fresh.querySelector(`#${CSS.escape(input.id)}`);
      if (!other) continue;
      if (input.type === 'checkbox') {
        input.checked = other.checked;
        input.disabled = other.disabled;
        const c = input.parentElement.querySelector('.ec-cg__value-count');
        const n = other.parentElement.querySelector('.ec-cg__value-count')?.textContent.trim();
        if (c && n != null && c.textContent.trim() !== n) roll(c, n);
      } else if (document.activeElement !== input) {
        input.value = other.value;
      }
    }
    for (const facet of this.querySelectorAll('.ec-cg__facet')) {
      const other = fresh.querySelector(`.ec-cg__facet[data-facet="${CSS.escape(facet.dataset.facet)}"]`);
      const badge = facet.querySelector('.ec-cg__facet-count');
      const nextBadge = other?.querySelector('.ec-cg__facet-count');
      if (badge && nextBadge) {
        badge.hidden = nextBadge.hidden;
        badge.textContent = nextBadge.textContent;
      }
    }
  }

  /** Swap one part (or add/remove it) from the fresh render. */
  #replace(selector, fresh, after) {
    const current = this.querySelector(selector);
    const next = fresh.querySelector(selector);
    if (next && current) current.replaceWith(document.importNode(next, true));
    else if (next) this.querySelector(after)?.after(document.importNode(next, true));
    else current?.remove();
  }

  #sync(selector, fresh) {
    const el = this.querySelector(selector);
    const next = fresh.querySelector(selector);
    if (!el || !next) return;
    el.hidden = next.hidden;
    el.textContent = next.textContent;
  }

  #onClick = (event) => {
    const load = event.target.closest('.ec-cg__load');
    if (load) {
      event.preventDefault();
      return this.loadMore(load);
    }
    // Chips and Clear all: follow the link's query without a page load.
    const link = event.target.closest('[data-ec-cg-link], .ec-cg__sheet-foot .ec-cg__clear');
    if (link) {
      event.preventDefault();
      const query = new URL(link.href, location.href).search.slice(1);
      const focusAfter = this.querySelector('.ec-cg__count');
      this.#setForm(query);
      this.refresh(query).then(() => {
        // The chip is gone; keep focus somewhere sensible.
        if (!this.contains(document.activeElement) || document.activeElement === document.body) focusAfter?.focus?.();
      });
      return;
    }
    if (event.target.closest('.ec-cg__filter-open')) return this.openFilters();
    if (event.target.closest('[data-ec-cg-close]')) return this.closeFilters();
  };

  /** Make the form match a query (for chips and Clear all). */
  #setForm(query) {
    const params = new URLSearchParams(query);
    for (const input of this.querySelectorAll('.ec-cg__facets input')) {
      if (input.type === 'checkbox') input.checked = params.getAll(input.name).includes(input.value);
      else if (input.type !== 'range') input.value = params.get(input.name) || '';
    }
    for (const range of this.querySelectorAll('.ec-cg__facets ec-range')) {
      const [lo, hi] = range.querySelectorAll('input[type="range"]');
      if (lo && hi) range.set?.(Number(params.get(lo.name) ?? lo.min), Number(params.get(hi.name) ?? hi.max));
    }
    const sort = this.querySelector('.ec-cg__sort-select');
    if (sort) sort.value = params.get('sort_by') || sort.options[0]?.value;
  }

  /* ------------------------------------------------------ phone sheet */

  openFilters() {
    const sheet = this.querySelector('.ec-cg__sheet');
    const panel = this.querySelector('[data-ec-cg-panel]');
    if (!sheet || !panel || sheet.open) return;
    this.#opener = document.activeElement;
    sheet.querySelector('[data-ec-cg-slot]').append(panel);
    sheet.showModal();
    if (!motion.reduced(this)) {
      motion.animate(sheet.querySelector('.ec-cg__sheet-panel'), [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 'dur-panel', easing: 'out' });
      motion.animate(sheet.querySelector('.ec-cg__scrim'), [{ opacity: 0 }, { opacity: 1 }], { duration: 'dur-enter', easing: 'out' });
    }
  }

  async closeFilters() {
    const sheet = this.querySelector('.ec-cg__sheet');
    if (!sheet?.open) return;
    if (!motion.reduced(this)) {
      await Promise.all([
        motion.animate(sheet.querySelector('.ec-cg__sheet-panel'), [{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 'dur-exit', easing: 'in', fill: 'forwards' }).finished,
        motion.animate(sheet.querySelector('.ec-cg__scrim'), [{ opacity: 1 }, { opacity: 0 }], { duration: 'dur-exit', easing: 'in', fill: 'forwards' }).finished,
      ]).catch(() => {});
    }
    sheet.close();
    sheet.querySelectorAll('*').forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    this.querySelector('.ec-cg__aside')?.append(this.querySelector('[data-ec-cg-panel]'));
    (this.#opener?.isConnected ? this.#opener : this.querySelector('.ec-cg__filter-open'))?.focus({ preventScroll: true });
  }

  /* -------------------------------------------------------- load more */

  async loadMore(button = this.querySelector('.ec-cg__load')) {
    if (this.#busy || !button) return;
    this.#busy = true;
    button.setAttribute('aria-busy', 'true');
    const idle = button.querySelector('.ec-button__label').textContent;
    const slow = setTimeout(() => this.#label(button, this.dataset.labelLoading), 150);
    try {
      const url = new URL(button.getAttribute('href'), location.href);
      url.searchParams.set('section_id', this.dataset.sectionId);
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const fresh = new DOMParser().parseFromString(await res.text(), 'text/html').querySelector('ec-collection-grid');
      const cards = [...(fresh?.querySelectorAll('.ec-pc') || [])].map((c) => document.importNode(c, true));
      for (const src of new Set(cards.flatMap((c) => [...c.querySelectorAll('script[type="module"][src]')].map((s) => s.getAttribute('src'))))) {
        import(new URL(src, location.href).href).catch(() => {});
      }
      this.querySelector('[data-ec-cg-results] .ec-pc-row').append(...cards);
      this.#arrive(cards, 40);
      this.#progress();

      const next = fresh?.querySelector('.ec-cg__load');
      if (next) button.setAttribute('href', next.getAttribute('href'));
      else this.#finish(button);

      cards[0]?.querySelector('.ec-pc__link:not([tabindex="-1"])')?.focus({ preventScroll: true });
      announce(this.querySelector('.ec-cg__progress').textContent.trim());
      emit(this, 'ec:collection:load', { count: cards.length });
    } catch {
      nudge(button);
      announce('Something went wrong. Please try again.', { assertive: true });
    } finally {
      clearTimeout(slow);
      if (button.isConnected) this.#label(button, idle);
      button.removeAttribute('aria-busy');
      this.#busy = false;
    }
  }

  #arrive(cards, step) {
    if (motion.reduced(this)) return;
    cards.forEach((card, i) =>
      motion.animate(card, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], {
        duration: 'dur-panel',
        easing: 'out',
        delay: Math.min(i, 8) * step,
        fill: 'backwards',
      }),
    );
  }

  #progress() {
    const shown = this.querySelectorAll('[data-ec-cg-results] .ec-pc').length;
    const total = Number(this.dataset.total) || shown;
    const text = this.querySelector('.ec-cg__progress');
    if (text) text.textContent = (this.dataset.labelProgress || 'Showing [shown] of [total]').replace('[shown]', shown).replace('[total]', total);
    this.querySelector('.ec-cg__fill')?.style.setProperty('--_ratio', String(shown / total));
  }

  /** Everything's shown: the button bows out, the progress stays. */
  #finish(button) {
    if (motion.reduced(this)) return button.remove();
    motion
      .animate(button, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(4px)' }], { duration: 'dur-exit', easing: 'in', fill: 'forwards' })
      .finished.then(() => button.remove(), () => button.remove());
  }

  #label(button, text) {
    const current = button.querySelector('.ec-button__label:not([data-leaving])');
    if (!current || current.textContent === text) return;
    const next = document.createElement('span');
    next.className = 'ec-button__label';
    next.textContent = text;
    current.dataset.leaving = '';
    button.append(next);
    swap(current, next).then(() => current.remove());
  }
}

define('ec-collection-grid', EcCollectionGrid);
export default EcCollectionGrid;
