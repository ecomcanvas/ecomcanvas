# EC Endorsement

`<ec-endorsement>`: a banner of social proof. A title between laurels
("Customers' choice"), one line with the number that matters, up to four
faces and a link. On a mouse it tilts towards the pointer in 3D.

## Install

Needs `core`. Copy `ec-endorsement.js` and `ec-endorsement.css` to
`assets/`, `ec-endorsement.liquid` to `snippets/` and
`block.ec-endorsement.liquid` to `blocks/ec-endorsement.liquid`.

## Behaviour

- Title with an icon (star, award, leaf, heart or none) between two laurels,
  rich text (put the number in bold), faces from image pickers (or three
  colour circles when none are chosen), and a link.
  The whole banner is the link; its focus ring goes round the banner.
- Tinted background by default, or plain with a hairline.
- **Tilt:** the banner rotates up to 8° towards the pointer, and the title,
  text and faces sit at different depths so they move against each other. A
  soft light follows the pointer. Values glide towards the pointer each
  frame and settle flat when it leaves.
- Transforms and opacity only, so nothing around it moves. No shadows.
- Mouse only. Touch screens, keyboard users and reduced motion get the same
  banner, still. Turn the tilt off in the block settings.

`el.tilt(0.8, 0.2)` points the banner by hand (0 to 1 across it);
`el.tilt()` lets go. The movement is the library's shared `depth()`
helper.

## Settings

Icon, title, text, show faces, four faces, link label and URL, background,
tilt.

## Known limits

- The claim is the merchant's text. Keep it true and checkable.
