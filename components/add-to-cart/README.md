# EC Add to cart

`<ec-add-to-cart>` — a product add-to-cart button whose idle, loading, success
and error states morph into each other. Handles sold-out variants and
option combinations that don't exist.

## Install

Copy into the theme (or run `theme-test/install.sh <theme> add-to-cart`):

| File | Goes to |
|---|---|
| `ec-add-to-cart.js`, `ec-add-to-cart.css` | `assets/` |
| `ec-add-to-cart.liquid` | `snippets/` |
| `block.ec-add-to-cart.liquid` | `blocks/ec-add-to-cart.liquid` |
| everything in `components/core/` | same rules (once per theme) |

**Horizon:** in the theme editor, open the product template, add a block to
the product information section and pick **EC Add to cart**. Hide Horizon's own
Buy buttons block.

**Dawn:** use the **EC Buy box** section (`components/buy-box`), or render the snippet from your own section:

```liquid
{% render 'ec-add-to-cart', product: product, options: section.settings, id: section.id %}
```

## Settings

| Setting | Default | Notes |
|---|---|---|
| Product | closest product | Set automatically on product pages |
| Labels: Add / Adding / Added / Try again / Sold out / Unavailable | as named | "Adding" is read by screen readers, and shown in place of the spinner under reduced motion |
| Show price in button | on | Price rolls when the variant changes. With EC Quantity breaks cards in the section it shows the chosen tier's total, and with EC Subscription the plan's price |
| After adding | Open cart drawer | Or stay on page, or go to the cart page. Without the EC Cart drawer on the page, behaves as "stay" |
| Success message duration | 1400 ms | How long "Added" holds before returning to idle |
| Size | Large | Small 36px, Medium 44px, Large 52px. Same scale as every ecomcanvas control |
| Button style | Primary | Primary, secondary, outline |
| Button colour, Button text colour | theme | Empty means inherit the theme's button colours |
| Custom corner radius | off | Otherwise inherits the theme's button radius |
| Space above, Space below | 0 | Added to the theme's own gap between blocks |

## Attributes

| Attribute | |
|---|---|
| `state` | `idle` · `loading` · `success` · `error` · `sold-out` · `unavailable`. Reflected; set it to force a state |
| `variant-id` | Variant to add |
| `data-exists`, `data-available` | Whether the current variant exists and is in stock |
| `after-add` | `drawer` · `stay` · `cart-page` |
| `success-hold` | ms |
| `data-style` | `primary` · `secondary` · `outline` |
| `data-size` | `sm` · `md` · `lg` |

## Events

All bubble from the element.

| Event | `detail` |
|---|---|
| `ec:add:start` | `{ items }` — cancel with `preventDefault()` to stop the add |
| `ec:add:success` | `{ cart, added, sections, items }` |
| `ec:add:error` | `{ error, items }` — `error.code` is `sold_out`, `limit`, `network` or `unknown`; `error.message` is shown to the shopper |

Listens for `ec:variant:change` (`detail.variant` = variant object or `null`)
on the nearest `[data-ec-scope]` or `.shopify-section`.

## Methods

`add()` · `reset()` · `state` (get/set)

## Behaviour notes

- Fast adds (under 150 ms) go straight to success. Once the spinner appears,
  it stays at least 450 ms so it never flashes.
- Quantity comes from a `quantity` field in the same form, a field linked with
  `form="…-form"`, an `<ec-quantity-stepper>` in the same section, or failing
  that any `input[name=quantity]` there. Defaults to 1. Line item properties and `selling_plan` fields in
  the form are sent too.
- Sold out and unavailable use `aria-disabled`, not `disabled`, so the button
  stays focusable and its label says why.
- Before JavaScript loads it is a working product form that posts to `/cart/add`.

## Known limits

- Doesn't listen to Horizon's or Dawn's own variant pickers yet; it follows
  `ec:variant:change` only.
- One variant per button. Bundles and multi-add aren't supported.

## The light

With a mouse, a soft light sits under the pointer inside the button, so
the surface answers before anything is pressed. It's the label's colour at
low strength, so it suits any theme and all three button styles. Sold-out
and unavailable buttons don't get it, and neither does reduced motion.

When an add succeeds, the spinner gives way to a tick that draws itself in.
EC Sticky add to cart, Quick add and Quick view use this same button, so
they behave the same.

