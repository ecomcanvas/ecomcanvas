# EC Rewards bar

`<ec-rewards-bar>`: progress toward free shipping and gift tiers. The fill
eases, the amount left rolls, and the fill knocks each tier's bead over like
a coin as it reaches it.

## Install

Copy into the theme (or run `theme-test/install.sh <theme> rewards-bar`):

| File | Goes to |
|---|---|
| `ec-rewards-bar.js`, `ec-rewards-bar.css` | `assets/` |
| `ec-rewards-bar.liquid` | `snippets/` |
| `section.ec-rewards-bar.liquid` | `sections/ec-rewards-bar.liquid` |
| everything in `components/core/` | same rules (once per theme) |

**On its own:** add the **EC Rewards bar** section anywhere and give it Tier
blocks. Works in Dawn and Horizon.

**In the cart drawer:** add Tier blocks to the **EC Cart drawer** section
instead; it renders this bar at the top of the cart.

## Tiers

Each Tier block has **Spend at least** (in the store's currency), **Reward**
(the end of the sentence, e.g. "free shipping", "a free tote") and **Icon**
(truck, gift, tag, or none for a plain dot). List tiers lowest first; up to
four.

This is display only. It doesn't apply discounts or add gifts: set those up in
Shopify (automatic discounts, shipping rates) so they match.

## Settings

| Setting | Default | Notes |
|---|---|---|
| Empty cart | `Spend [amount] to unlock [reward]` | Before anything is in the cart; `[amount]` is the first tier |
| On the way | `[amount] away from [reward]` | `[amount]` rolls as the cart changes |
| Every tier reached | `You’ve unlocked [reward]` | `[reward]` lists every tier: "free shipping and a free tote" |
| Tier reached (screen readers) | `Unlocked [reward]` | Announced when a tier is crossed |
| Small burst when a tier is reached | off | Eight dots scatter from the marker |

Amounts drop their pence when they're whole: "£75 away", "£6.40 away".
When crossing a tier changes the goal ("…free shipping" → "…a free tote"),
the new message appears as the fill reaches that tier, not before. Moving
forward, the old message lifts away; going back below a tier, it drops down,
the same way the digits roll.

The bar never changes height. Liquid renders every message it can show,
invisibly, in the same spot, so the space is always as tall as the longest one
at whatever width the bar has. On a narrow bar where the finished message
wraps to two lines, the space is two lines from the start, before and after
JavaScript.

## The moment

The bar's signature moment. Each tier's marker shows its icon on a small
bead (or a plain dot with no icon) until it's reached.

- **The bead turns over.** As the fill hits a bead, it knocks it over like
  a coin: the icon side turns away, the bead changes face while it is
  edge-on, and it comes round solid, a little too big, and settles. About
  half a second in all.
- **The tick draws itself** as the bead lands.
- **A ring opens out** from the bead once, the same ring the wishlist
  heart throws.
- A plain dot (no icon) grows past its full size and settles into a node
  with a tick, with the same ring.
- With the burst setting on, eight small dots scatter from the bead's edge.
- When the last tier is reached, the fill and every node ease to the
  success colour and the message gets a tick, as the fill arrives at the
  end.
- Going back below a tier, the node returns to its icon (or shrinks back to
  a dot) as the fill passes, without a turn.
- Under reduced motion the marker simply changes and the message updates.

## Attributes

| Attribute | |
|---|---|
| `subtotal` | Cart subtotal in cents. Follows the cart automatically |
| `manual` | Stop following the cart; drive `subtotal` yourself |
| `burst` | Turns the burst on |
| `data-complete` | Present when every tier is reached (set by Liquid and the script) |

## Events

| Event | `detail` |
|---|---|
| `ec:rewards:tier-reached` | `{ tier }` with `threshold`, `reward`, `index` |
| `ec:rewards:tier-lost` | `{ tier }` |

## Properties

`subtotal` (get/set, cents), `tiers` (each with `reached`).

## Accessibility

The track is a `progressbar` labelled by the message, with `aria-valuetext`
set to the message itself ("£12.40 away from free shipping"). Crossing a tier
is announced politely.

## Known limits

- Thresholds are converted with `Shopify.currency.rate` for shoppers in another
  currency. The server-rendered fill assumes the store currency, so in another
  currency the fill can adjust slightly once the script runs (no layout shift).
- Amounts are formatted in the browser with `Intl.NumberFormat` (Liquid uses
  `money_without_trailing_zeros`), which can differ slightly from the theme's
  money format.
- Tier icons are solid 12px glyphs in a 22px bead. Tiers closer together than
  about 7% of the highest threshold (e.g. £70 and £75 out of £150) will have
  overlapping beads on a narrow bar; space them further apart or use "None".
- Tiers must be entered lowest first for the server-rendered message to be
  right; the script sorts them anyway.
