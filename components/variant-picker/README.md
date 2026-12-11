# EC Variant picker

`<ec-variant-picker>`: colour swatches and size pills. One elastic ring per
option stretches across to the chosen value and snaps in; sold-out and
impossible combinations are marked; the price, image, address and the rest
of the page follow along.

## The elastic ring

Each option has one ring. Pick a new value and the ring's leading edge gets
there first, so for a moment it is stretched between the old choice and the
new one. Then the trailing edge snaps in after it, and the swatch or label
it lands on dips and springs back.

- It takes 280 to 440ms, longer for a longer journey.
- Pick again part-way and it carries on from where it is.
- If the values wrap onto a second line, a move between lines is a plain
  glide.
- Keyboard choices and reduced motion move the ring instantly.

## Install

Copy into the theme (or run `theme-test/install.sh <theme> variant-picker`):

| File | Goes to |
|---|---|
| `ec-variant-picker.js`, `ec-variant-picker.css` | `assets/` |
| `ec-variant-picker.liquid` | `snippets/` |
| `block.ec-variant-picker.liquid` | `blocks/ec-variant-picker.liquid` |
| everything in `components/core/` | same rules (once per theme) |

**Horizon:** add the **EC Variant picker** block to the product information
section, above EC Quantity and EC Add to cart, and hide Horizon's own variant
picker.

**Dawn:** use the **EC Buy box** section (`components/buy-box`), which puts
the picker, quantity and button together.

**Image swap:** wrap the product image in an element with `data-ec-media`
in the same section. The element should stack its children in one grid cell
(`display: grid` and `grid-area: 1 / 1` on the images) so the crossfade never
changes its size.

**Price:** give any price element in the section `data-ec-price` (and an
optional compare-at price `data-ec-compare-price`). It rolls to the new price.

## Swatches or pills

An option renders as swatches when any of its values has a Shopify swatch
(Settings → Custom data → Swatches, or category metafields), colour or image.
Every other option renders as pills. Products with a single default variant
render nothing.

## Value states

Each value shows what you'd get by picking it with your other choices as they
are:

| State | Means | Looks |
|---|---|---|
| `available` | That variant exists and is in stock | Normal |
| `sold-out` | It exists but is out of stock | Crossed out, muted. Still selectable |
| `unavailable` | That combination doesn't exist | Crossed out, dimmed further. Still selectable |

Selecting a sold-out or impossible value is allowed on purpose: the add to
cart button then says "Sold out" or "Unavailable".

## Settings

| Setting | Default | Notes |
|---|---|---|
| Product | closest product | |
| Sold out, Unavailable | `sold out`, `unavailable` | Read after the value's name by screen readers |
| Low stock | `Only [count] left` | Shown with a dot at the end of the last option's label row, e.g. `Size  M ···· • Only 3 left` |
| Update the page address | on | `?variant=` |
| Swap the product image | on | Needs `data-ec-media` |
| Show low stock at or below | 5 | 0 turns the note off |
| Size | Medium | Pills are 36 / 44 / 52px tall; swatches 20 / 28 / 36px |
| Custom corner radius | off | Pills follow the theme's button radius; swatches are always round |

## Attributes

`variant-id` (current variant), `update-url`, `swap-image`,
`low-stock-threshold`, `data-size`, `data-ready` (set once the script has
taken over).

## Events

| Event | `detail` |
|---|---|
| `ec:variant:change` | `{ variant, previous, selectedOptions, source }`. `variant` is `null` when the combination doesn't exist. `source` is `pointer`, `keyboard`, `api` or `init` |

The add to cart button and quantity stepper listen for this in the same section.

## Methods and properties

`select({ Colour: 'Olive', Size: 'M' })` or `select(['Olive', 'M'])`,
`variant`, `variants`, `selectedOptions`.

## Keyboard

Each option is a native radio group: Tab moves between options, arrow keys
move between values and select them. Keyboard choices move the ring and
labels instantly, without animation.

## Known limits

- Up to 250 variants (Shopify's Liquid limit on `product.variants`).
- Combined listings (separate products per colour) aren't supported yet.
- Theme galleries (Dawn's, Horizon's) don't follow the image swap; they get
  `ec:variant:change` and `variant.media.id` to act on.
- Doesn't sync with Horizon's or Dawn's own variant pickers; use one or the other.
