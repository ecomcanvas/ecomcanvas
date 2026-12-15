# EC Accordion

`<ec-accordion>`: rows of product details (or anything) that open and close
with an eased height. Plain `<details>` underneath.

## Install

Needs `core`. Copy (or run `theme-test/install.sh <theme> accordion`):

| File | Goes to |
|---|---|
| `ec-accordion.js`, `ec-accordion.css` | `assets/` |
| `section.ec-accordion.liquid` | `sections/ec-accordion.liquid` |

In the theme editor, add the **EC Accordion** section to any template (on a
product page, place it under the product information) and add **Row** blocks.
Row content accepts dynamic sources, so a row can show a product metafield.

## Behaviour

- Each row is a native `<details>`: without JavaScript it opens and closes
  instantly and is fully accessible.
- With JavaScript, opening eases the height from 0 over 260ms (ease-out);
  closing is faster. Clicking again mid-way reverses from where it is.
- The + becomes a − by collapsing its vertical bar, and flips back the moment
  you click to close, not when the row has finished.
- Optional: one row open at a time.
- Keyboard: Enter or Space toggles; ↑ ↓ Home End move between headings.
- Accordions can sit inside each other's rows (EC Ingredients inside a
  product details row, say): each one opens, closes and moves focus
  through its own rows only.

## Settings

Section: Heading, One row open at a time. Row: Title, Content (rich text),
Open to start with.

## Events and methods

`ec:accordion:open`, `ec:accordion:close` (`{ item }`). `toggle(item, open?)`
returns a promise; `items`.

## Markup (for use outside the section)

```html
<ec-accordion class="ec ec-acc" data-size="md">
  <div class="ec-acc__list">
    <details class="ec-acc__item">
      <summary class="ec-acc__summary"><span>Title</span><span class="ec-acc__icon" aria-hidden="true"></span></summary>
      <div class="ec-acc__body"><div class="ec-acc__inner">…</div></div>
    </details>
  </div>
</ec-accordion>
```

## Known limits

- No theme block yet; it's a section, so in Horizon it sits under the product
  information rather than inside it.
- Browser find-in-page can't open a closed row.
