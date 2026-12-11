# EC Quick view

`<ec-quick-view>`: a product in a window, with the library's gallery, rating,
price, picker, stepper and add to cart.

## Install

Needs `core`, `product-gallery`, `rating`, `price`, `variant-picker`,
`quantity-stepper` and `add-to-cart`. Copy `ec-quick-view.js` and
`ec-quick-view.css` to `assets/`, and both `section.ec-quick-view.liquid` and
`section.ec-quick-view-content.liquid` to `sections/`. Add **EC Quick view**
to the footer group; the content section isn't added in the editor.

## Opening it

Any link or button with `data-ec-quick-view="{{ product.url }}"`. EC Product
cards show a "Quick view" pill on the image on hover; it only appears on real
pointers and only when this section is on the page.

## Opening out of the card

The window's signature moment.

- Opened from an EC Product card, the window grows out of that card, and
  the card's photo lifts off the page and flies into the window's gallery,
  growing as it goes (420ms). The card's own photo is hidden while the
  window is open, so there is only ever one of it.
- Closing by hand (×, Escape, the backdrop) sends the photo back to its
  card (300ms) as the window shrinks towards it.
- The photo only flies when the window opens on the same picture the card
  shows, and only flies back if you're still on that picture. Otherwise the
  window simply grows from the card and fades away.
- After an add there's no return flight: the window closes and the cart
  drawer's own landing takes over.
- Opened from any other link or button, the window grows from that button.
- Works the same in the phone sheet. Reduced motion: none of it.
- Transform, clip-path and opacity only.

## Behaviour

- Fetches `/products/{handle}?section_id=ec-quick-view-content`, then opens.
  The trigger shows busy only after 150ms. Products are cached for the visit.
- Inside, the components share one scope, so they follow each other as in
  EC Buy box. The picker doesn't change the page's URL here.
- After a successful add the window closes and the cart drawer opens.
- Escape, the backdrop or × close it; focus returns to the trigger. Page
  scroll is locked without the page shifting.
- A centred window on desktop; on phones a bottom sheet with the image capped
  so the details stay in view.
- Cmd/Ctrl-click opens the product page in a new tab. If loading fails, it
  goes to the product page.

## Events

`ec:quick-view:open` with `{ url }`, `ec:quick-view:close`.

## Methods

`open(productUrl, opener?)`, `close()`.

## Known limits

- "View full details" isn't a setting yet (the content section has none).
- The flight looks for EC Product card's photo; a custom card needs the
  same class names (`.ec-pc`, `.ec-pc__media`) to get it.

## Without Pro

- Rating (`rating`)
- Price (a plain one until then) (`price`)

These come with Pro. Until then each has a placeholder from
`components/pro-placeholders/`, which the CLI adds for you. The component
works without them.
