# EC Swatches

`<ec-swatches>`: colour dots under a product card's image. Hover previews a
colour's photo; choosing one keeps it, points the card's links at that
variant, and EC Quick add on the same card shows that colour's sizes.

## Install

Needs `core`. Copy `ec-swatches.js` and `ec-swatches.css` to `assets/`,
`ec-swatches.liquid` to `snippets/`, `block.ec-swatches.liquid` to
`blocks/ec-swatches.liquid`. EC Product cards include it.

```liquid
{% render 'ec-swatches', product: card_product %}
```

## Behaviour

- The colour option is the first one with Shopify swatches, or named Colour,
  Color (and a few other languages). Products without one render nothing.
- Dots use the swatch colour or image; values without a swatch show their
  first letter. Up to five, then "+2" linking to the product.
- On a real pointer, hovering a dot cross-fades the card image to that
  colour's image (preloaded first, so no blank flash). Leaving the row returns
  to the chosen colour after 120ms, so moving between dots doesn't flicker.
- Choosing a dot moves the ring, rewrites the card's product links to
  `?variant=…`, and fires `ec:card:variant`. EC Quick add on the same card
  switches its size strip to that colour.
- "The card" is found without theme-specific markup: the image is the first
  `<img>` in the nearest ancestor that has one, and Quick add answers when it
  and the swatches share an ancestor holding no other quick add.
- Sold-out colours get the variant picker's diagonal stroke and still preview.

## Settings

Most swatches before +N (5), Sold out (screen readers).

## Events

`ec:card:variant` with `{ variant: { id, options } }`, from the chosen dot.

## Known limits

- The card image is swapped by `src`; a theme's `srcset` on that image is
  dropped once a colour is previewed.
- Colours without their own variant image keep the product's image.
