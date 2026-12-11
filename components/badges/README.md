# EC Badges

Small labels for a product: Sold out, −20% (or Sale), Low stock,
New. At most two, most useful first. With a mouse or keyboard on the card,
the sale badge turns over to the money saved. Pure Liquid and CSS, no
JavaScript.

## Install

Needs `core`. Copy `ec-badges.css` to `assets/`, `ec-badges.liquid` to
`snippets/`, `block.ec-badges.liquid` to `blocks/ec-badges.liquid`. EC Product
cards render them in the image's top-left corner.

```liquid
{% render 'ec-badges', product: card_product, corner: true %}
```

## Rules

| Badge | When | Looks like |
|---|---|---|
| Sold out | No variant is available | Muted, with an empty ring |
| −20% / Sale | Compare-at price above price (cheapest variant) | Filled, the only strong one |
| Low stock | Tracked stock across variants at or below the threshold (5) | Warning tone, with a dot |
| New | Tagged `new`, or published in the last 30 days | Plain |

The corners follow the theme: square themes get square labels.

## The turn

- "−20%" turns over to "Save £7.00" when the card is hovered, or has
  keyboard focus in it, and turns back after. It works on EC Product cards,
  Horizon's (`product-card`) and Dawn's (`.card-wrapper`) cards, any card
  marked `data-ec-badge-card`, whatever image a corner badge is pinned to,
  and on the badge itself.
- The badge is always as wide as its longer side, so nothing moves.
- On touch screens it's just the percentage, at its own width.
- Screen readers get one line: "Sale: −20%, Save £7.00".
- Only where one variant really has both prices. When the lowest price and
  lowest compare-at price belong to different variants, it stays plain.
- Put `data-turned` on `.ec-badges` to show the other side yourself.

## Settings

Position (in line, image corner), Most badges at once (2), Sale badge style,
Turn over to the money saved (on; percentage style only), Low stock
threshold, New for (days), labels.

## Known limits

- Badges describe the product, not the selected variant; they don't change
  with the variant picker.
- "Low stock" needs Shopify inventory tracking with "continue selling" off.
