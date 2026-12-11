# EC Price

`<ec-price>`: the price, and on sale the compare-at price struck through with
a "Save 20%" badge. Follows the variant picker in the same section.

## Install

Needs `core`. Copy `ec-price.js` and `ec-price.css` to `assets/`,
`ec-price.liquid` to `snippets/`, `block.ec-price.liquid` to
`blocks/ec-price.liquid`. EC Buy box includes it (Show price).

## Behaviour

- On `ec:variant:change` the price rolls (up for higher, down for lower).
- On sale, the compare-at price and badge rise in after the price, on the same
  row, so the price never moves. Off sale they fade out, faster.
- The badge shows a percentage (rounded down) or an amount without trailing
  zeros. Display only: it's Shopify's compare-at price, no discount logic.
- Underneath: unit price (when set), a tax and shipping line in Shopify's
  standard wording (or your own), and Shop Pay instalments when the store has
  them. The instalments form's variant id follows the picker.
- Screen readers hear "Sale price £92.00, Regular price £115.00".

## Settings

Size (S/M/L), Savings badge (percentage, amount, none), Savings text
(`Save [amount]`), tax and shipping note (on, custom text), Shop Pay
instalments (on), screen-reader labels.

## Events

`ec:price:change` with `{ variant, onSale }`.

## Known limits

- Percentages are worked out per variant; there's no "up to 30%" range.
- The instalments banner is Shopify's own element and its own styling.
