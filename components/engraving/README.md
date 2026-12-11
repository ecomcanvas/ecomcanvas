# EC Engraving

`<ec-engraving>`: a text field with a live preview of the words on the
product image.

In the gallery it is shown as EC Product options' `engraving` field type,
which renders this snippet with the field's name, limit and required flag
(`label`, `limit`, `required` parameters). The block still works on its own.

## Install

Needs `core` and `add-to-cart`. Copy `ec-engraving.js` and
`ec-engraving.css` to `assets/`, `ec-engraving.liquid` to `snippets/` and
`block.ec-engraving.liquid` to `blocks/ec-engraving.liquid`.

## Behaviour

- The preview shows the product's image (or one you choose) with the text
  laid over it. You set its position (across and down, as percentages), size
  (a share of the image's width, so it scales), rotation and colour.
- Up to three lettering styles: serif, sans, script. Each pill is set in its
  own typeface. With one style the choice is hidden.
- A countdown shows the characters left; the limit is enforced.
- Saved as line item properties: "Engraving: SAMUEL" and "Engraving
  lettering: Script" (using your label). With no text, neither is sent.
- "Required" stops the add until text is entered, with a message at the
  field. "Capitals only" shows and saves capitals.
- `element.value`, `element.lettering`, `ec:engraving:change`.

## Known limits

- **A guide, not a proof.** The lettering uses fonts already on the
  shopper's device, so it differs between devices and from your engraver's
  typeface. The saved value is the style's name, not a font.
- The preview is flat text: it doesn't follow curves, perspective or
  material.
- It can't charge for engraving. For a fee, add an engraving product with EC
  Bundle in its Add-ons style.
- One line of text.
- With "Capitals only", the order shows the text as typed; treat it as
  capitals when you make it.
