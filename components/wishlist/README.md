# EC Wishlist

`<ec-wishlist-button>` and `<ec-wishlist-count>`: a save button whose heart
turns pink and bursts when pressed, and a header badge with the number saved. Saved
products are kept in the shopper's browser.

## Install

Needs `core`. Copy (or run `theme-test/install.sh <theme> wishlist`):

| File | Goes to |
|---|---|
| `ec-wishlist.js`, `ec-wishlist.css` | `assets/` |
| `ec-wishlist-button.liquid`, `ec-wishlist-count.liquid` | `snippets/` |
| `block.ec-wishlist-button.liquid` | `blocks/ec-wishlist-button.liquid` |

**Product page (Horizon):** add the **EC Wishlist** block to the product
information section. "Button with label" matches EC Add to cart's height.

**Product cards:** place the block inside the card image with **Pin to the
image's top corner**, or render the snippet there:

```liquid
{% render 'ec-wishlist-button', product: card_product, style: 'icon', corner: true %}
```

**Header count:** render `{% render 'ec-wishlist-count' %}` next to a heart
icon in the header (a theme edit).

## Behaviour

- Saved products are a list of handles in `localStorage` (`ec-wishlist`). No
  app, no account. If storage is blocked (private mode), it works for the page.
- Saving: the heart turns pink, beats once and throws out a ring and dots
  (see The heart, below); removing shrinks the fill away quietly. With a
  label, it swaps between Save and Saved.
- Every heart for the same product, every count, and other open tabs update
  together. Only the heart you pressed animates.
- Inside an element with `data-ec-store="name"`, hearts and counts keep a
  list of their own (`ec-wishlist:name`). Previews use it so a demo on one
  page doesn't light up hearts in another; a theme doesn't need it.
- It's a toggle button (`aria-pressed`). Changes are announced. Inside a card
  link it doesn't follow the link.
- The server can't know what's saved, so hearts render unsaved and catch up
  instantly when the script runs (no layout change).

## Settings

Style (Heart only / Button with label), Pin to the image's top corner, Save,
Saved, Button size, Saved heart colour (pink unless you choose another).

## JavaScript

```js
ecomcanvas.wishlist.items          // ['globe-runner-hoodie', …]
ecomcanvas.wishlist.has(handle)
ecomcanvas.wishlist.toggle(handle, on?)
ecomcanvas.wishlist.for(element)   // the list that element uses (see data-ec-store)
```

Events: `ec:wishlist:change` on `document` (`{ key, handle, saved, items }`), plus
`ec:wishlist:add` / `ec:wishlist:remove` from the button pressed.

## Known limits

- Lives in one browser on one device; it doesn't follow a customer account.

## The heart

Saving is the one place the library celebrates.

- **Colour**: the heart turns pink when saved. Set "Saved heart colour" on
  the block, or `--ec-heart-override` in CSS, for another colour.
- **Press**: only the heart gives under your finger (to 84%); the button
  around it holds still.
- **Steady width**: the button is always as wide as the longer of Save and
  Saved, so it never changes size when the label swaps.
- **Heartbeat**: it dips to 80%, pops to 124% and settles, in under half a
  second. Each beat has its own easing.
- **Burst**: as it pops, a ring expands and eight dots in three tints fly
  out about one and a half heart-widths and fade. They are made for the
  moment and removed afterwards.
- **Removing** is quiet: the fill shrinks away and the colour goes back.
- It plays only on the heart that was pressed, never on page load or when
  another tab changes the list, and not at all for shoppers who ask for
  reduced motion (the colour still changes).
- Transform and opacity only.
