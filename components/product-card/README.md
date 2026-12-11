# EC Product card

`ec-product-card.liquid`: the compact card (image, title, price, with EC Quick
add and EC Wishlist on the image) shared by EC Recommendations and EC Recently
viewed, plus the row that lays several out. It isn't a section on its own.

## Install

Needs `core`, `quick-add`, `wishlist`, `badges` and `swatches`. Copy (or let the installer do it):

| File | Goes to |
|---|---|
| `ec-product-card.css` | `assets/` |
| `ec-product-card.liquid` | `snippets/` |

## Use

```liquid
{{ 'ec-product-card.css' | asset_url | stylesheet_tag }}
<div style="container-type: inline-size; --ec-pc-columns: 4;">
  <div class="ec-pc-head"><h2 class="ec-pc-heading">Heading</h2></div>
  <ul class="ec-pc-row" role="list">
    {% for p in collection.products limit: 4 %}
      {% render 'ec-product-card', product: p, id: section.id %}
    {% endfor %}
  </ul>
</div>
```

| Parameter | |
|---|---|
| `product` | The product |
| `id` | Prefix for the card's Quick add id, such as `section.id` |
| `quick_add` | `false` to leave Quick add out |
| `wishlist` | `false` to leave the heart out |
| `badges` | `false` to leave EC Badges out |
| `swatches` | `false` to leave EC Swatches out |
| `quick_view` | `false` to leave the Quick view pill out (it only shows when EC Quick view is on the page) |

## Layout

- The row is a grid with `--ec-pc-columns` columns. When its container is
  under 560px wide it becomes a swipeable strip, each card about two-thirds
  wide so the next one peeks in. The row's parent must be a size container.
- `data-layout="grid"` on the row keeps it a grid when narrow (3 columns under
  900px, 2 under 560px) instead of a strip; EC Collection grid uses it.
- `.ec-pc-head` holds the heading and an optional action on one baseline, with
  16px below, so every row of cards starts the same distance from its title.
- On a real pointer, hovering a card zooms its image slightly and underlines
  the title.

## Known limits

- Shows the product's lowest price; sale prices and badges aren't shown.
- Images are cropped to 4:5.

## Hover

- With a mouse, the photo zooms in slightly on hover. Touch and reduced
  motion get a still card. No script needed.

## Without Pro

- Badges (`badges`)
- Quick add (`quick-add`)
- Swatches (`swatches`)

These come with Pro. Until then each has a placeholder from
`components/pro-placeholders/`, which the CLI adds for you. The component
works without them.
