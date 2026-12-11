# EC Promo code

`<ec-promo-code>`: a discount code with what it's for, a field that copies
it when pressed, and an Apply button that has it waiting at checkout.

## Install

Needs `core`. Copy `ec-promo-code.js` and `ec-promo-code.css` to `assets/`,
`ec-promo-code.liquid` to `snippets/` and `block.ec-promo-code.liquid` to
`blocks/ec-promo-code.liquid`.

**Create the discount in Shopify first.** This shows a code; it can't
create one, and what the code is worth is whatever you set there.

## Behaviour

- Built from the library's own field and button, at the same height and
  rounding as EC Newsletter's row. The dashed edge on the field is the one
  thing that says "coupon".
- **First view**: the first time the code is fully on screen it is dialled
  in, character by character, like a departure board settling. Once only.
  Screen readers always get the real code.
- **Copy**: the whole field is the copy button. Pressing it copies the
  code; the copy icon becomes a tick that draws itself, then comes back
  after a moment. The field doesn't move or change size.
- **Apply** uses Shopify's own discount link (`/discount/CODE`), fetched in
  the background, so the code is waiting at checkout and the shopper stays
  where they are. The button's label swaps to a tick and "Applied" and it
  settles from the accent colour to a quiet fill, a ring opens out from it
  once, and the small print changes
  to "Applied. It will come off at checkout." The button keeps its width.
- Without JavaScript the Apply button is a link that works the ordinary
  way: it applies the code and returns to the same page.
- With no code set, nothing is shown.
- Transform, opacity and colour only. Reduced motion makes it instant.

## Settings

Discount code, Text, Small print, Show the Apply button, and the wording
(Apply button, Button after applying, Small print after applying, Copy
button name, Announced after copying).

## JavaScript

```js
const el = document.querySelector('ec-promo-code');
el.copy();          // copies, returns true or false
el.apply();         // asks Shopify to hold the code
el.applied;         // true / false, can be set
el.flash();         // plays the "copied" moment without copying
el.reveal({ again: true }); // dials the code in again
```

Events: `ec:promo-code:copy` and `ec:promo-code:apply` (`{ code }`).

## Accessibility

The field is a button named "Copy code WELCOME10", described by the line
above it. Copying and applying are announced.

## Known limits

- It can't tell whether the code is valid, expired or already used:
  Shopify decides at checkout. Put any conditions in the small print.
- Everyone sees the same code, so don't describe it as personal.
- A long code is cut with an ellipsis on narrow screens; it still copies
  in full.
- Applying in the background is tested against the playground's stand-in
  for the discount link, not a real store.
