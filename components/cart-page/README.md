# EC Cart page

`<ec-cart-page>`: the full cart, for the cart template. Lines on the left
that arrive, leave and update in place; a summary on the right that stays
in view; one column on small screens with Check out kept in reach.

It is EC Cart drawer laid out as a page: the same lines, the same optional
rows, the same settings.

## Install

Needs `core` and EC Cart drawer (its lines, styles and script are shared),
plus whichever add-ons you turn on. The installer brings them all:

```
npx ecomcanvas add cart-page
```

By hand: copy `ec-cart-page.js` and `ec-cart-page.css` to `assets/` and
`section.ec-cart-page.liquid` to `sections/ec-cart-page.liquid`, then
install EC Cart drawer.

In the theme editor open the **Cart** template, hide the theme's own cart
sections and add **EC Cart page**.

## Settings

The same as EC Cart drawer (labels, Tier blocks for the rewards bar,
suggestions, free gift, gift wrap, gift message, save for later, savings,
discount code, shipping estimate, note, and the Delivery date, Donation and
Terms blocks), plus:

- **Show express checkout buttons**: Shop Pay, Apple Pay and the others the
  store has on, under Check out.
- **Keep Check out in reach on phones**: a bar with the subtotal and Check
  out at the bottom of the screen until the real button is in view.
- **This is the page's main heading**: makes "Your cart" the `<h1>`.

## Behaviour

- Quantities are sent once the shopper pauses (350ms). The price dims until
  Shopify confirms; if it refuses, the quantity goes back and the line says
  why.
- Remove is instant. The line only comes back if Shopify says no.
- A removed line can be brought back for 6 seconds with Undo (see "Undo
  remove" in EC Cart drawer's README).
- Subtotal and item count roll. Lines open and close their own space; the
  empty state arrives once the last line has gone.
- The layout follows the room the cart has, not the screen: two columns
  from 800px of its own width.
- The summary stays in view while a long cart scrolls, clear of EC Header
  when that's installed (`--ec-header-height`). Set `--ec-cart-page-top` to
  place it yourself.
- With EC Cart drawer on the same store, the drawer stands down on this
  page: the cart icon and "added" don't open a second copy of the cart.
- Without JavaScript it is a plain form: number fields, an "Update cart"
  button and Check out.

## Accessibility

- "Your cart" is a real heading; the summary is a labelled `<aside>`.
- Changes are announced: "Linen Overshirt, quantity 2. Subtotal £136.00.",
  "Removed Linen Overshirt."
- The bar on phones is `inert` while it's out of view, so it's never
  reached by keyboard or screen reader when it can't be seen.

## Not checked yet

A real store and a real phone; right-to-left; express checkout buttons
(they only exist on a live store).

## Without Pro

- Cart upsell (`cart-upsell`)
- Save for later (`save-for-later`)
- Cart savings (`cart-savings`)
- Checkbox (a plain one until then) (`checkbox`)
- Gift picker (`gift-picker`)
- Gift wrap (`gift-wrap`)
- Gift message (`gift-message`)
- Donation (`donation`)
- Delivery date (`delivery-date`)
- Discount code (`discount-code`)
- Shipping estimate (`shipping-estimate`)

These come with Pro. Until then each has a placeholder from
`components/pro-placeholders/`, which the CLI adds for you. The component
works without them.
