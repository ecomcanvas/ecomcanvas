# EC Product options

`<ec-product-options>`: extra fields on a product, saved to the cart line as
line item properties.

## Install

Needs `core`, `add-to-cart`, `date-picker` (for `date` fields) and
`engraving` (for `engraving` fields). Copy `ec-product-options.js` and
`ec-product-options.css` to `assets/`, `ec-product-options.liquid` to
`snippets/` and `block.ec-product-options.liquid` to
`blocks/ec-product-options.liquid`. EC Cart drawer shows the values under
the line.

## Fields

One per line, in the product's `custom.options` multi-line text metafield
or the block's Fields setting:

```
Label | type | detail | required
Initials | text | 3 | required
Gift note | textarea | 120
Thread colour | choice | Natural, Navy, Rust | required
Font | select | Serif, Sans
Include a gift receipt | checkbox
Needed by | date
Embroidery | engraving | 10
```

Types: `text`, `textarea` (detail = character limit), `select`, `choice`
(pills; detail = choices), `checkbox` (detail = the saved value, default
Yes), `date` (today or later), `engraving` (detail = character limit).

An `engraving` field is EC Engraving: the words laid over the product photo
as they're typed, with serif, sans and script lettering. Its preview is set
in the block under **Engraving preview** (lettering styles, capitals only,
help text, image, position across and down, size, rotation, colour,
placeholder). It checks its own required text, with the message at the
field. The text and lettering are saved as properties ("Embroidery: Samuel",
"Embroidery lettering: Script").

## Behaviour

- Each control is named `properties[Label]` and joined to EC Add to cart's
  form, so the values travel with the add. Empty fields aren't saved.
- Limited text fields count down ("3 left").
- On `ec:add:start`, empty required fields stop the add: each is marked with
  a message under it, and one line under EC Add to cart names them all
  ("Still needed: initials and thread colour"). The first is focused and the
  line is announced. Filling a field clears its message and takes it off the
  line.
- `element.values`, `element.validate()`, and `ec:options:change`.
- Without JavaScript, pass `form_id` and the browser's own required-field
  check applies.

## Known limits

- Fields cannot change the price. For a paid extra use EC Bundle's Add-ons style.
- No conditional fields (show B when A is ticked) and no file upload yet.
- The date field is EC Date picker, open from today for a year; it knows
  nothing about your delivery days.
- A label starting with `_` is hidden from the cart, as Shopify hides it at
  checkout.

## Without Pro

- Date picker (`date-picker`)
- Engraving (`engraving`)

These come with Pro. Until then each has a placeholder from
`components/pro-placeholders/`, which the CLI adds for you. The component
works without them.
