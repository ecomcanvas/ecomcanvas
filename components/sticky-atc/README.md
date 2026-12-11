# EC Sticky add to cart

`<ec-sticky-atc>`: a compact buy bar that slides up from the bottom once the
main add to cart button has scrolled out of view above, and away again when it
comes back.

## Install

Needs `core` and `add-to-cart`. Then copy (or run
`theme-test/install.sh <theme> sticky-atc add-to-cart`):

| File | Goes to |
|---|---|
| `ec-sticky-atc.js`, `ec-sticky-atc.css` | `assets/` |
| `ec-sticky-atc.liquid` | `snippets/` |
| `block.ec-sticky-atc.liquid` | `blocks/ec-sticky-atc.liquid` |

**Horizon:** add the **EC Sticky add to cart** block to the product
information section, alongside EC Add to cart.

**Dawn:** render the snippet inside the EC Buy box section, or any section
that also renders EC Add to cart:

```liquid
{% render 'ec-sticky-atc', product: product, options: section.settings, id: section.id %}
```

## Behaviour

- Watches the main EC Add to cart in the same section. It appears only once
  that button has gone off the **top** of the screen, never before the shopper
  has reached it.
- Showing and hiding are interruptible transitions: scroll back quickly and it
  reverses mid-way. While hidden it's out of the tab order and unheard.
- The button inside is a medium-size EC Add to cart in the same section, so it
  follows the variant picker, the quantity stepper, sold-out states, and opens
  the cart drawer. The variant name and thumbnail follow along too.
- Layout follows the bar's own width: thumbnail · title · button when there's
  room; under 440px the title goes so the button keeps its full label and
  price. On phones it docks edge to edge above the home indicator.
- Corner radius is the button's radius plus the bar's padding, so the button
  sits concentric inside it.

**The button** is EC Add to cart itself, so it has that button's light
under the pointer and its wave on a successful add.

## Settings

Labels (Add, Added, Sold out), Show price in button, After adding, Button
style, Custom corner radius. Each means the same as on EC Add to cart.

## Attributes

| Attribute | |
|---|---|
| `watch` | Selector for the button to watch (default: the first `ec-add-to-cart` in the section that isn't inside this bar) |
| `static` | Show in place instead of fixed to the screen (previews) |
| `data-visible` | Present while shown |

## Events and properties

`ec:sticky:show`, `ec:sticky:hide`. `visible` (get/set).

## Known limits

- Sits above most theme content (z-index 40). Theme chat widgets in the bottom
  corner may overlap it.
- One per page.
