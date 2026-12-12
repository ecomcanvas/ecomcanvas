# ecomcanvas

[![npm](https://img.shields.io/npm/v/ecomcanvas?color=111)](https://www.npmjs.com/package/ecomcanvas)
[![MIT licence](https://img.shields.io/badge/licence-MIT-111)](LICENSE)
[![Shopify Online Store 2.0](https://img.shields.io/badge/Shopify-Online%20Store%202.0-111?logo=shopify&logoColor=white)](https://ecomcanvas.com)

Free components for Shopify themes, in plain Liquid, CSS and JavaScript. They
live in your theme, with no app, and take on its colours and shapes. Each one
is on [ecomcanvas.com](https://ecomcanvas.com), where you can try it with your own brand
colour and corners.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/media/cart-drawer-dark.gif">
    <img src=".github/media/cart-drawer-light.gif" width="420" alt="The free cart drawer: products arrive, a quantity goes up, a line is removed with an undo, and the totals and rewards bar update each time.">
  </picture>
</p>
<p align="center"><sub>The free <a href="https://ecomcanvas.com/components/cart-drawer">cart drawer</a>, as it comes.</sub></p>

## Install

In your theme folder (the one with `layout/` and `sections/`):

```bash
npx ecomcanvas add cart-drawer
```

It copies the component in with everything it needs, and never touches the
theme's own files. Later, `npx ecomcanvas update` brings fixes, and leaves
alone any file you've edited. See [cli/README.md](cli/README.md).

By hand: copy a component's files from `components/<name>/` and from
`components/core/` into the theme.

| File | Goes to |
|---|---|
| `*.js`, `*.css`, pictures | `assets/` |
| `section.<name>.liquid` | `sections/<name>.liquid` |
| `block.<name>.liquid` | `blocks/<name>.liquid` |
| other `.liquid` | `snippets/` |

Each component's README says what else it needs. Then add the **EC …** block
or section in the theme editor.

Works with Online Store 2.0 themes. Tested in Dawn and Horizon.

## What's here

### Components

- **[Add to cart](https://ecomcanvas.com/components/add-to-cart)**: A product button that morphs between adding, added and error, and knows when a variant is sold out or doesn’t exist.
- **[Product card](https://ecomcanvas.com/components/product-card)**: The card every product list uses: image, badges, wishlist heart, colour swatches, Quick add, title and price. Pro adds Quick add.
- **[Wishlist](https://ecomcanvas.com/components/wishlist)**: A save button with a heart worth pressing: it turns pink, beats once, and throws out a ring and a few dots of confetti.
- **[Variant picker](https://ecomcanvas.com/components/variant-picker)**: Colour swatches and size pills with one elastic ring that stretches across to your choice and snaps in, honest sold-out states, and an image that follows along.
- **[Endorsement](https://ecomcanvas.com/components/endorsement)**: Social proof as a banner: a title between laurels, one line with the number that matters, a few faces and a link.
- **[Product gallery](https://ecomcanvas.com/components/product-gallery)**: Swipeable product images with thumbnails, a gliding ring, a rolling counter, and zoom that follows the pointer.
- **[Promo code](https://ecomcanvas.com/components/promo-code)**: A discount code in a field that copies it, with an Apply button that has it waiting at checkout.
- **[Quick view](https://ecomcanvas.com/components/quick-view)**: A product in a window, without leaving the page: gallery, rating, price, options, quantity and add to cart, all working together as on the product page. Pro adds Rating.
- **[Quantity stepper](https://ecomcanvas.com/components/quantity-stepper)**: A quantity control whose number rolls, that speeds up when held, and pushes back at its limit with a reason.
- **[Sticky add to cart](https://ecomcanvas.com/components/sticky-atc)**: A compact buy bar that slides up from the bottom once the main add to cart button has scrolled out of view, and follows the chosen variant and quantity.
- **[Price](https://ecomcanvas.com/components/price)**: The price, and on sale the old price struck through with a “Save 20%” badge.
- **[Cart drawer](https://ecomcanvas.com/components/cart-drawer)**: A side panel (a sheet on phones) where lines arrive and leave smoothly, quantities update in place, totals roll, and an empty cart still looks designed. Pro adds Gift picker, Gift wrap, Gift message, Donation, Delivery date, Discount code, Shipping estimate, Cart upsell, Save for later, Cart savings and Checkbox (a plain one until then).
- **[Rewards bar](https://ecomcanvas.com/components/rewards-bar)**: Shows how close the cart is to free shipping or a gift. Fills smoothly, rolls the amount left, and flips each tier’s bead over like a coin when it’s reached.

### Blocks

- **[Product options](https://ecomcanvas.com/components/product-options)**: Extra fields on a product, saved on the cart line and the order: embroidery or engraving with a live preview on the photo as the shopper types, a colour, a gift note, a date.
- **[Accordion](https://ecomcanvas.com/components/accordion)**: Product details rows that open and close with an eased height, a + that becomes a −, and arrow keys between headings.

### Sections

- **[Cart page](https://ecomcanvas.com/components/cart-page)**: The full cart, for the cart template: lines on the left that arrive, leave and update in place, and a summary on the right that stays in view. Pro adds Cart upsell, Save for later, Cart savings, Checkbox (a plain one until then), Gift picker, Gift wrap, Gift message, Donation, Delivery date, Discount code and Shipping estimate.
- **[Collection grid](https://ecomcanvas.com/components/collection-grid)**: Product cards with Shopify filters and sorting, removable filter chips, and “Load more” instead of page numbers. Pro adds Range slider (a plain one until then) and Quick add.
- **[Testimonials](https://ecomcanvas.com/components/testimonials)**: Customer quotes as a pile of cards to leaf through. Drag the top one off, or press next, and it goes round to the back; the next is already there to read.

## Pro

[Pro](https://ecomcanvas.com/pricing) adds the rest of the library: 78 more components,
blocks and sections, $99 paid once. Some free components can use Pro ones,
like the cart drawer showing Gift picker or Discount code. Without Pro, small
placeholders stand in for them (`components/pro-placeholders/`) and the free
component works without them.

## Licence

The code in this repository is MIT licensed: use it, change it and share it,
on any number of stores. See [LICENSE](LICENSE). Pro components have their
own licence (https://ecomcanvas.com/licence).
