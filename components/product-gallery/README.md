# EC Product gallery

`<ec-product-gallery>`: swipeable product images with thumbnails, a gliding
ring, a rolling counter, zoom that follows the pointer, and a full-screen
view the photo lifts into.

## Install

Needs `core`. Copy (or run `theme-test/install.sh <theme> product-gallery`):

| File | Goes to |
|---|---|
| `ec-product-gallery.js`, `ec-product-gallery.css` | `assets/` |
| `ec-product-gallery.liquid` | `snippets/` |
| `block.ec-product-gallery.liquid` | `blocks/ec-product-gallery.liquid` |

**Horizon:** add the **EC Product gallery** block to the product section's
media column and hide Horizon's own gallery. **Dawn:** render the snippet in
your own section (it pairs with EC Buy box):
`{% render 'ec-product-gallery', product: product, id: section.id %}`.

## Behaviour

- Slides are a native scroll-snap track: swiping is the browser's own
  scrolling, with momentum, smooth on any phone.
- The frame takes the first image's aspect ratio from the start; nothing
  moves as images or the script load. The first image loads with high
  priority, the rest lazily.
- Thumbnails (desktop): one ring glides to the current image, like the variant
  picker's. The current thumbnail scrolls into view in a long strip.
- The counter's digits roll in the direction you moved.
- Arrows appear on hover on desktop and hide at either end. With the gallery
  focused: ← → step, Home and End jump; keyboard moves are instant.
- Zoom on hover (mouse only): 1.8× from wherever the pointer is.
- Follows EC Variant picker in the same section: picking a colour scrolls to
  that variant's image. Opens on the selected variant's image.

## Full screen

The gallery's signature moment.

- Press the photo (or the small button in its corner, or Enter with the
  gallery focused) and it lifts off the page and grows to fill the screen.
  It starts from exactly where it was: same place, same crop, same rounded
  corners, even mid-zoom. Its place on the page stays empty while it's up,
  and the page's own background colour closes in behind it. 420ms.
- Inside: swipe or use the arrows and arrow keys to move between photos; a
  counter shows where you are. A sharper copy (2400px) replaces each photo
  once the view has settled.
- Closing puts the photo back where it lives (300ms): the close button,
  Escape, or pressing anywhere outside the photo. If you moved to another
  photo, the gallery on the page has moved with you, so it lands in the
  right place.
- Drag the photo up or down to throw it back: it follows the pointer and
  the background thins; let go past 90px and it returns to the page, less
  than that and it springs back.
- It's a modal dialog: focus stays inside and returns to what opened it.
  Reduced motion opens and closes it without the flight.
- Transform, clip-path and opacity only.

## Settings

Image fit (fill / whole image), Zoom on hover, Open full screen when
pressed, Show thumbnails, and the screen-reader labels (Previous, Next,
Full screen button, Close full screen).

## Events and methods

`ec:gallery:change` (`{ index, mediaId }`), `ec:gallery:open` and
`ec:gallery:close` (`{ index }`). `goTo(index, { smooth })`, `index`,
`slides`, `openFullScreen(index?)`, `closeFullScreen()` (returns a promise),
`isFullScreen`.

## Known limits

- Videos and 3D models show their preview image only.
- Thumbnails are hidden on phones (the counter shows position).
- No pinch-zoom inside the full-screen view yet.
- The page behind doesn't scroll while full screen is open, but its
  scrollbar stays visible (hiding it would move the page, and the photo
  has to land where it left).
