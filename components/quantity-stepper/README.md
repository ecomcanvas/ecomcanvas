# EC Quantity stepper

`<ec-quantity-stepper>`: − [number] +. The number rolls, held buttons speed
up, and at the limit it pushes back and says why.

## Install

Copy into the theme (or run `theme-test/install.sh <theme> quantity-stepper`):

| File | Goes to |
|---|---|
| `ec-quantity-stepper.js`, `ec-quantity-stepper.css` | `assets/` |
| `ec-quantity-stepper.liquid` | `snippets/` |
| `block.ec-quantity-stepper.liquid` | `blocks/ec-quantity-stepper.liquid` |
| everything in `components/core/` | same rules (once per theme) |

**Horizon:** add the **EC Quantity** block to the product information section,
above EC Add to cart. Give both the same Size to line them up. The add-to-cart
button picks up the quantity automatically from the same section.

**Dawn:** use the **EC Buy box** section (`components/buy-box`), or render the snippet from your own section:

```liquid
{% render 'ec-quantity-stepper', product: product, options: section.settings, id: section.id %}
```

Pass `form: 'some-form-id'` to submit the quantity with a form elsewhere on the page.

## Settings

| Setting | Default | Notes |
|---|---|---|
| Product | closest product | Its selected variant sets the limits |
| Quantity, Decrease, Increase | as named | Screen-reader labels |
| Limit reached: stock | `Only [count] left` | Shown when stock is the limit |
| Limit reached: quantity rule | `Max [count] per order` | Shown when a quantity rule is the limit |
| Size | Large | Small 36px, Medium 44px, Large 52px. Match the add to cart button |
| Custom corner radius | off | Otherwise inherits the theme's button radius |

## Limits

From the variant: `quantity_rule.min`, `quantity_rule.increment` and
`quantity_rule.max`, or stock (`inventory_quantity`) when inventory is tracked
and overselling is off, whichever is lower. They update on `ec:variant:change`.

## Attributes

`value` (via the property), `min`, `max`, `step`, `disabled`, `pending`,
`data-size`, `data-max-reason` (`stock` or `rule`).

`pending` is for when the cart is updating: buttons stop responding and the
number dims. The cart drawer uses it.

## Events

| Event | `detail` |
|---|---|
| `ec:quantity:change` | `{ value, previous, source }`. `source` is `pointer`, `hold`, `keyboard`, `typed`, `button-key` or `api` |
| `input`, `change` | Native, from the inner input, on every step |

## Methods and properties

`value` (get/set), `min`, `max`, `step`, `stepUp()`, `stepDown()`. The step
methods return `false` when a limit stopped them.

## Keyboard

↑ / ↓ step · Page Up / Page Down jump by ten (stopping at the limit) ·
Home / End go to the minimum / maximum · typing is clamped when the field loses
focus. Keyboard changes don't animate.

## Known limits

- Hold-to-repeat starts after 400ms and tops out at about 22 steps a second.
- The field fits three digits. Quantities above 999 still work but are tight.
- The note opens below the control and pushes content beneath it down by one
  line while it's open.
