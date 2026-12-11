# EC Collection grid

`<ec-collection-grid>`: EC Product cards in a grid, with Shopify filters,
sorting and "Load more" instead of page numbers.

## Install

Needs `core`, `range` (the price slider) and `product-card` (and what
that needs: `quick-add`, `wishlist`, `badges`, `swatches`). Copy `ec-collection-grid.js` and
`ec-collection-grid.css` to `assets/`, `section.ec-collection-grid.liquid` to
`sections/ec-collection-grid.liquid`. Use it on the collection template in
place of the theme's grid, or on any page with a collection chosen.

## Behaviour

- Server-rendered first page with Shopify's `paginate`. Load more fetches the
  next page of this section (Section Rendering API) and appends its cards,
  each rising in 40ms after the last.
- "Showing 24 of 48" and a thin progress bar update; when everything is
  shown the button fades away.
- Focus moves to the first new product, and the new count is announced.
- "Loading…" appears only if Shopify takes more than 150ms. On an error the
  button shakes and the error is announced.
- Columns: the setting (4) on wide screens, 3 in containers under 900px, 2
  under 560px.
- Without JavaScript, Load more is a link to the next page.

## Filters and sorting

- Uses Shopify's storefront filters (`collection.filters`, set up in the
  Search & Discovery app) and sort options. List filters are tick boxes with
  counts; price is a two-thumb slider (EC Range slider), and a thumb
  resting at its end isn't counted as a filter.
- Ticking (several quick ticks make one request), changing a price or the
  sort fetches this section with those parameters. The results swap in and
  the counts update in place, so focus and open groups are kept. Values with
  no matching products are disabled.
- Active filters show as chips above the grid; each removes itself, and
  Clear all keeps the sort. The product count rolls and is announced.
- The address bar follows (`?filter.v.option.colour=Sand&sort_by=…`), so a
  filtered view can be shared and survives a reload. Load more keeps the
  filters.
- Wide: filters in a sticky 220px sidebar. Under 760px: a Filter button (with
  the number active) opens them in a bottom sheet with "Show 4 products" and
  Clear all.
- Without JavaScript it's a form with an Apply button, and the chips are
  links.

## Settings

Collection, heading, products per load (12), columns (4), show filters, show
sorting, labels (button, loading, progress with `[shown]` and `[total]`,
product count, Filter, Show `[count]`, Clear all, no results, sort).

## Events

`ec:collection:load` with `{ count }`, `ec:collection:filter` with
`{ query }`.

## Methods

`loadMore()`, `refresh(query)`, `openFilters()`, `closeFilters()`.

## Known limits

- Filters only exist on collection pages (Shopify's rule); with a collection
  chosen on another page, it's a plain grid.
- Pages loaded with Load more aren't kept in the URL, so a reload starts from
  the first page (with the same filters).
- Colour filters show Shopify's swatches (set on the colour metafield values)
  beside each name; values without a swatch are names only.

## Without Pro

- Range slider (a plain one until then) (`range`)
- Badges (`badges`)
- Quick add (`quick-add`)
- Swatches (`swatches`)

These come with Pro. Until then each has a placeholder from
`components/pro-placeholders/`, which the CLI adds for you. The component
works without them.
