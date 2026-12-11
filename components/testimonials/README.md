# EC Testimonials

`<ec-testimonials>`: customer quotes with stars, as a pile of cards to leaf
through, or in a row that snaps card by card.

## Install

Needs `core`. Copy `ec-testimonials.js` and `ec-testimonials.css` to
`assets/`, `section.ec-testimonials.liquid` to
`sections/ec-testimonials.liquid`. Add the section and a Quote block for each
testimonial.

Each quote has a face beside the name: a colour circle, one of eight
gradients in turn, or the customer's photo if you add one in **Photo**.

**Coming from an earlier version:** the pile is the default, so a section
added before it existed becomes a pile. To keep the row, set Layout to "Row
of cards".

## Pile

- One quote, large, on top; the next two show under its edges.
- Next, or dragging or swiping the top card either way, takes it off and
  puts it at the back. Previous brings the back one to the top. It goes
  round and round; the count says where you are.
- A dragged card follows the finger. Let go before 80px, without a flick,
  and it goes back. Pressing again mid-move carries on from where it is.
- Focus the pile and use the arrow keys; those change the quote without
  moving anything, and so does reduced motion.
- The tallest quote sets the height, so nothing below moves. Quotes over 180
  characters are set smaller.
- It never moves by itself.

## Row

- A native scroll-snap row: swipe, trackpad and arrow keys (once the row has
  focus) all work.
- The arrows scroll one card at a time (instantly under reduced motion), grey
  out at either end, and are hidden when every card fits or before
  JavaScript.
- Three cards across in wide spaces, two in medium, one with a peek on phones.

## Accessibility

Every quote is in the list, in order, in both layouts, and none is hidden
from screen readers. Moving to a quote in the pile announces it. Without
JavaScript the pile is a plain list of all of them. Stars read as "5 out of 5
stars".

## Settings

Heading, layout, previous and next labels. Quote blocks: quote, name, detail,
stars (0 hides them).

## Methods

`step(1)` / `step(-1)` in both. Pile: `show(index)`, `current`.

## Known limits

- Quotes are entered by hand; it doesn't pull from a review app.
- In the pile, text on a card can't be selected by dragging over it.
