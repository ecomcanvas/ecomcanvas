# ecomcanvas system

The rules every component follows so the library feels like one thing. The
numbers live in `ec-tokens.css`; this file says when to use which. If a
component needs a value that isn't here, add a token, don't hard-code it.

## Size

Every control comes in three sizes, set with `data-size` on the root. All of a
control's metrics come from the size, so two controls of the same size line up
to the pixel when placed side by side.

| Size | Height | Inline padding | Gap | Text | Icon | Use for |
|---|---|---|---|---|---|---|
| `sm` | 36px | 12px | 6px | 14px | 16px | Cart lines, dense lists |
| `md` | 44px | 16px | 8px | 15px | 18px | Default |
| `lg` | 52px | 24px | 8px | 16px | 20px | The main buy action and what sits beside it |

- Sizes are px. Dawn sets `html { font-size: 62.5% }`, so rem would shrink us.
- Touch targets are at least 44px. `sm` controls extend their hit area with a
  pseudo-element; hit areas never overlap a neighbour's. Where a control
  can't have a pseudo-element (a `<select>`) or the hit area would overlap,
  it grows to 44px under `@media (pointer: coarse)` instead. One exception:
  card swatches get 36px areas on touch (a shortcut; the product page's
  picker is full size).
- Anything you can type into is 16px on touch screens (`max(16px, …)`), or
  iOS zooms the page. Scope smaller desktop sizes under `(pointer: fine)`.
- Native `<button>`s and `<select>`s set `color: inherit`; otherwise they
  take the system's ButtonText (black on a dark theme).
- Controls fill the width they're given unless they have a natural width
  (a stepper). Width never changes with state.

### Small shared pieces

These turn up in many components, so each has one size:

| Piece | Size | Token |
|---|---|---|
| Close button on a dialog, drawer or sheet; carousel arrows | 40px, 18px icon, 44px hit area | `--ec-icon-button`, `--ec-icon-size` |
| Close button on a toast or small card; controls over a picture | 32px, 14px icon, extended hit area | `--ec-icon-button-sm`, `--ec-icon-size-sm` |
| Filter and choice chips (FAQ topics, review filters, donation amounts) | 36px, 14px text; 44px on touch | `--ec-chip-height`, `--ec-font-label` |
| Count bubble (cart, wishlist, filters) | 18px, 12px text | `--ec-count-size`, `--ec-font-micro` |
| Line icon stroke | 1.6 | `--ec-icon-stroke` |

The header and mobile menu's own icon buttons stay 44px to match the bar
they sit in. Ticks and marks that carry meaning keep their own stroke.

## Space

One 4px scale: 4, 8, 12, 16, 24, 32 (`--ec-space-1` to `-6`). Gaps inside a
control use `--ec-control-gap`. The note under a control sits 8px below it.
A group's label sits 8px above its controls (`--ec-label-gap`); groups are 16px
apart (`--ec-group-gap`). Labels are 14px (`--ec-font-label`).

Spacing declarations use the tokens, never raw pixels. Each of these jobs
has one size, wherever it turns up:

| Job | Size | Token |
|---|---|---|
| A section's heading (22px) to its content | 24px | `--ec-section-gap` |
| A heading to its own intro line | 4px | `--ec-space-1` |
| A heading to controls that belong with it (search, filter chips) | 12px | `--ec-space-3` |
| A block's heading (17px) to its content | 12px | `--ec-space-3` |
| Above and below a row in a hairline list or table | 12px | `--ec-row-pad` |
| An icon and its text; chips in a row | 6px | `--ec-gap-inline` |
| Inside a panel or card | 16px, or 24px for a large card | `--ec-space-4`, `--ec-space-5` |
| A pill (status, counter, badge) | 4px by 12px | `--ec-space-1`, `--ec-space-3` |
| Between the two halves of a split section | 24 to 64px with the screen | `--ec-gutter` |
| A select's room for its chevron | 28px small, 36px full size | — |

6px is the only step off the 4px scale, and only as `--ec-gap-inline`.
Values of 1 to 3px are optical corrections (lining an icon up with a line of
text) and stay as written. A hero's padding and a gutter may scale with the
screen using `clamp()`; nothing else does.

### Outside a component

Components have no outside margin. The parent spaces them, so the same block
fits a theme that uses `gap` and one that uses margins. Every block except
EC Sticky add to cart ends its settings with a Spacing group, `space_above`
and `space_below` (0 to 64px, 0 by default), drawn by `ec-space.liquid` as
padding on Shopify's own block wrapper. It adds to the theme's gap, and a
block with nothing to show takes none. A snippet rendered from a section gets
its space from that section.

## Shape

- **Every control shares one shape**, `--ec-radius-control`: buttons,
  inputs, selects and dropdown triggers, steppers, option pills. They match
  the theme's button radius, or are pills without one; a store sets `--ec-control-radius-override` (0 for square) and
  they all change together, so a button never disagrees with the field
  next to it. Shapes inside a control derive from it (a stepper's hover
  fill is the control radius minus its inset).
- Textareas use `--ec-radius-textarea` (the control radius, capped at
  20px): a multi-line box can't be a pill.
- Round icon buttons stay circles. Badges and counters use
  `--ec-radius-pill`.
- Everything that isn't a single-line control takes the library's radius
  (`--ec-radius`, 8px, never the theme's button radius; 0 when the theme's
  buttons are square): cards and panels (via `--ec-radius-card`), images,
  multi-line option tiles (quantity tiers, plan options, quiz answers) and
  rows inside a list panel, which stay concentric with the panel.
- **No drop shadows.** The look is flat and clean: surfaces separate with a
  1px hairline (`--ec-color-line`, or a `0 0 0 1px` `--ec-color-ring` on
  floating panels), and dialogs with `--ec-scrim`. `box-shadow` is
  only for hairline rings and selection rings, never offset or blur.
- **A box's corner stays under about a quarter of its height.** Cards
  (blocks of content) take `--ec-radius-card` (24px at the library's 8).
  Strips, boxes of one or two lines such as a delivery date, a stock line
  or an upgrade offer, take `--ec-radius-strip` (12px): add
  `data-shape="strip"` beside `data-surface="card"`, or use the token on a
  panel. On a 56px strip the card radius is nearly half the height and
  reads as a pill. Both follow the Corners setting and go square together.
- Nested shapes are concentric: inner radius = outer radius − the inset
  between them, never the same number twice.
- **A border's colour says what it's for.** All 1px, three jobs:
  - Divider (list rows, table cells, a drawer's header and footer):
    `--ec-color-line`. It organises; it stays quiet.
  - Control (fields, selects, pills, option tiles, steppers, outline
    buttons, card-look checkboxes): `--ec-color-line-strong` at rest, the
    text colour on hover and when chosen. The edge says "you can act on
    this", so it's a step heavier than a divider.
  - Over images or colour (swatches, thumbnails, avatars) and floating
    panels (menus, the drawer's edge): `--ec-color-ring`, see-through, so it
    blends with whatever is under it.
- **One surface for every box.** Anything that reads as a box (a card, a
  banner, a toast, a panel, a list box) is the same flat surface from
  ec-tokens.css: one step from the page in oklch lightness (0.025 darker on
  a light page, 0.035 lighter on a dark one), no border, no shadow,
  `--ec-radius-card` (or concentric with its own inset). Never hand-roll a
  box with a border, a ring or `--ec-color-fill`.
  - White cards are opt-in per store: `--ec-surface-override: #fff` in the
    theme's custom CSS. Only on an off-white page; on a white page the card
    would have no edge.
  - Information blocks in the product column (delivery, stock, specs,
    reviews…) put `data-surface="card"` on their root, which adds 16px
    padding. Most have a Style setting (`surface`, Card by default, Plain
    where the theme already boxes the column).
  - A box inside a component adds the `.ec-surface` class and keeps its own
    padding.
  - The surface re-points `--ec-color-bg`, so fills and lines inside derive
    from it and stay visible.
- **Borders are for controls.** Fields, outline buttons, option tiles,
  checkboxes and steppers keep their 1px border: the edge says "you can act
  on this". Menus and popovers anchored to a control keep a hairline ring,
  because they open over content of the same colour.

## Colour

- **Stars are star gold**, `--ec-color-star` (`oklch(0.8 0.155 80)`), not a
  palette hue: shoppers read gold stars at a glance, and yellow at the
  palette's lightness is mustard. Draw stars with EC Rating; a store changes
  them with `--ec-star-override`.
- **The palette colours what's inside a component, never its controls.**
  Six hues: cobalt, iris, peony, ember, saffron, jade (`--ec-palette-<name>`,
  or `--ec-palette-1` to `-6` in that order for a series). They share one
  lightness and the same 82% of each hue's own chroma ceiling, so no hue
  outweighs another; L 0.62 on light pages (3:1 or better on a card), L 0.74
  on dark pages, picked automatically from the page's lightness.
  - Use it for data and decoration: chart and rating bars (one hue per
    series), illustration backdrops (a pale tint of one
    hue), and colours that mean something (a routine's morning, noon and
    evening).
- **One colour beside the brand colour follows the brand.** Where a
  component has a single colour of its own next to an accent button or
  mark (a progress fill, a timeline's dots, the days a pack covers), it
  uses `--ec-color-accent-hue` (the accent's hue at one middle lightness)
  and `--ec-color-accent-tint` (its pale fill), never a palette hue: cobalt
  beside a terracotta button looks like two brands. The palette is for
  when several colours are needed side by side. Rewards bar, Delivery
  estimate and Refill date do this.
  - Never for buttons, CTAs, links, radios, checkboxes or sliders: those
    stay neutral and take the theme's accent.
  - Never for status: success, warning and error keep their own colours,
    because they mean something.
  - A store replaces a hue with `--ec-palette-<name>-override`.
- Text and fonts are inherited from the theme. Never set `font-family`.
- Primary actions use `--ec-color-accent` / `--ec-color-accent-fg`, hover
  `--ec-color-accent-hover`. Quiet controls use `--ec-color-fill`, hover
  `--ec-color-fill-hover`.
- Anything that can't act right now (sold out, at a limit, pending) uses
  `--ec-color-disabled-bg` / `--ec-color-disabled-fg`, and `aria-disabled`
  rather than `disabled` so it stays focusable and can say why.
- Errors use `--ec-color-error`, only for text and small marks, never fills.

- **Never set `color` on an element that also uses a derived colour**
  (`--ec-color-fill`, `-line`, `-muted`, `-disabled-*`, anything mixed from
  `--ec-color-fg`). Those tokens mix from `currentColor`, the theme's inherited
  text colour; setting `color` on the same element silently changes them (a
  white tick turned a grey dot white). Put the text colour on a child instead.
  This can't be fixed in the tokens: browsers keep `currentColor` live even in
  registered properties.
- **Muted text with full-strength words inside** (a delivery date, the
  matched part of a search result): add `.ec-quiet` to the text and mark the
  words `strong`, `mark` or `.ec-loud`. It mutes the text *fill*, so
  `currentColor` inside stays the theme's colour. Don't set
  `color: var(--ec-color-fg)` on a child to "un-mute" it: `--ec-color-fg` is
  `currentColor`, so it just inherits the muted colour.
- A merchant's one-colour logo takes the text's colour with `.ec-logo-tint`
  on its `<img>` and `--_logo: url(…)`. Offer it as a setting; a logo in
  several colours is shown as uploaded.
- Scrims behind dialogs and sheets use `--ec-scrim`, which always darkens.

A fieldset's `<legend>` is not spaced by the fieldset's `gap`: it sits
outside the grid. Every visible legend sets its own `margin-bottom`
(`--ec-label-gap` for a label, more for a heading). Leaving it off puts
the label hard against the controls.

No text ever sits closer than 6px to a box below it (a field, a card, a
row with a border). A label is 8px above its field.

## Building blocks

Two form controls exist as components in their own right, for anything a
merchant wants to build: **EC Checkbox** and **EC Date picker**. A
component that needs a tick box or a date renders these snippets; it
doesn't draw its own. EC Cart drawer's Terms and Delivery date blocks are
thin uses of them.

In a custom element, don't store things on `this.popover`, `this.lang`,
`this.title` or `this.hidden`: they are the element's own attributes, and
assigning to them changes how it behaves.

### Tick box

One tick box for the whole library: `.ec-tick` in `ec-tokens.css`. Put it
straight after its checkbox and it follows it (ticked, pressed, hover,
focus, disabled):

```html
<input type="checkbox"><span class="ec-tick" aria-hidden="true"><svg viewBox="0 0 16 16" focusable="false"><path d="M3.6 8.4 6.6 11.4 12.4 4.8" pathLength="1"/></svg></span>
```

- `--_box` on an ancestor sets its size (18px by default).
- Add `ec-tick-input` to the checkbox when its label is a separate element:
  the invisible input then sits over the box in the same grid cell.
- Inside a toggle button it follows `aria-pressed`; `data-on` ticks it by
  hand, and `data-quiet` makes an always-on tick muted.
- Don't draw another one. EC Checkbox, the filters, add-ons, gift options,
  product options, compare and bundles all use this.

## Right to left

The library follows the page's direction (`dir="rtl"` on `<html>` or any
ancestor).

- Spacing, borders, alignment and positions use logical properties:
  `margin-inline-start`, `padding-inline`, `border-inline-end`,
  `inset-inline-start`, `text-align: start`. Never `left` or `right`.
- Sideways movement multiplies by `--ec-dir` (1, or -1 right to left):
  `translate: calc(-100% * var(--ec-dir, 1)) 0`. In scripts, `dir(el)` from
  ec-core.js gives the same number, and arrow keys use it.
- A fill that grows from the start edge sets its origin with it:
  `transform-origin: calc(50% - 50% * var(--ec-dir, 1)) center`.
- An arrow or chevron that means forward or back carries `data-ec-flip`
  and is mirrored. Ticks, pluses, play and pause are not.
- A select's chevron moves to the left with a `:dir(rtl)` rule.
- Counters such as "2 / 4" are isolated left to right.
- What stays physical, on purpose: points placed on a picture (hotspots,
  shop the look, engraving), the before/after slider, the 360 spin, and
  indicators a script positions in pixels (the variant picker's ring, the
  tab underline). `left: 50%` with a -50% translate is centring and is
  left alone.

The gallery has an RTL switch (development only) that turns every card
right to left.

## Type

- Controls: `--ec-control-font`, weight `--ec-weight-medium`. Notes: 13px,
  regular, muted; error tone for errors, warning tone for low stock.
- Group labels: 14px, name in medium weight, current value regular and muted.
- Section headings and panel titles (cart, size guide, "You might also
  like"): `--ec-font-title` (17px), medium, -0.01em, left-aligned. A page's or
  product's own title: `--ec-font-display` (22px).
- Weight never changes between states. State shows through colour or a mark.
- Errors never rely on colour alone: notes and `.ec-status` in the error tone
  carry an alert marker.
- Anything numeric that changes gets `data-ec-num` (tabular figures).

### The scale

Every `font-size`, `line-height` and `letter-spacing` comes from a token.

| Size | Token | For |
|---|---|---|
| 12px | `--ec-font-micro` | Count bubbles, flags, footnote marks. Nothing is smaller |
| 13px | `--ec-font-note` | Notes, captions, secondary lines |
| 14px | `--ec-font-label` | Labels and most interface text |
| 15px | `--ec-font-text` | Running interface text: a cart line's name, a table cell |
| 15px | `--ec-control-font` | Text inside a control. Changes with the control's size, so never use it for anything else |
| 16px | `--ec-font-body` | Prose meant to be read: a letter, a story, a hero's line |
| 17px | `--ec-font-title` | A block's heading, a panel's title |
| 22px | `--ec-font-display` | A section's heading |
| 22 to 30px | `--ec-font-headline` | A headline inside a section: a chapter, a large tile |

Larger display type (a hero heading, a big figure, a price) sets its own
size with `clamp()` and is the only type that does.

| Line height | Token | For |
|---|---|---|
| 1.2 | `--ec-leading-tight` | Headings and anything set large |
| 1.4 | `--ec-leading-ui` | Labels, notes, rows |
| 1.5 | `--ec-leading-body` | A few lines of description |
| 1.6 | `--ec-leading-prose` | Paragraphs meant to be read |

Tracking tightens with size: `--ec-track-title` (17px), `--ec-track-display`
(22px), `--ec-track-headline` (to 30px), `--ec-track-hero` (32px and up).
Sizes of 16px and under get none; small uppercase gets a little positive.

- Two weights only: `--ec-weight-regular` and `--ec-weight-medium`.
- Headings use `text-wrap: balance`. Intro lines under a heading stop at
  `65ch`.
- Underlines sit `--ec-underline-offset` (3px) below the text.
- Numbers that change or line up use `font-variant-numeric: tabular-nums`.
- Form fields are at least 16px on touch screens, so iPhones don't zoom.
- The font family is the theme's. The library never sets one.

## Supporting text

Short text that isn't a label or a button (stock, limits, errors, hints) is
where libraries look unfinished. Rules:

1. **Next to what it describes.** Text about a choice goes on that choice's
   row; text about a control goes directly under that control. Never on its
   own line in open space.
2. **Prefer a row that already exists.** If a label row is there, put status
   at its end (`.ec-status`, pushed right with `margin-left: auto`). That way
   nothing moves when it appears. Example: stock on the variant picker's last
   label row: `Size  M ··········· • Only 3 left`.
3. **Otherwise a note under the control** (`.ec-note`), 8px below, following
   the alignment of the control's *content*: under a full-width control whose
   label is centred (the add to cart button) the note is centred
   (`data-align="center"`); under anything whose content starts at the left
   (stepper, picker, fields) it starts at the control's left edge. A wrapped
   centred note stays one block with its lines left-aligned inside.
4. **One size, two tones.** 13px, regular weight. Muted for information,
   warning tone for low stock, error tone for errors. Status colours are as vivid
   as text allows: 4.8:1 on a light page, lighter values at 7:1 on a dark one.
5. **Never colour alone.** Warnings carry a dot, errors an alert icon; both
   are built into `.ec-note` and `.ec-status`.
6. **Short and specific.** "Only 3 left", "Max 4 per order", "You can only
   add 2 of this item". No "please", no "Error:", no full stops on fragments.
7. **Heard as well as seen.** Text that appears because of something the
   shopper did is also sent to `announce()`.
8. **One place per fact.** If a fact is already shown nearby (the button
   says "Sold out"), don't repeat it in a note.

## Motion

The library has five movements. A component uses these and nothing else.

| Movement | How | Tokens |
|---|---|---|
| **Press** | Add `.ec-press` to things that *do* something (buttons, steppers). Scales to 0.96 in 100ms, springs back. Never on things that are *chosen* (swatches, pills, tabs): their feedback is the glide, and a shrinking target under an arriving ring reads as a jump | `--ec-press-scale`, `--ec-dur-press`, `--ec-ease-spring` |
| **Swap** (one value replaces another in place) | `swap(out, in)` in ec-core.js. Out lifts 0.35em, fades and blurs 2px in 100ms (ease-in); in rises from 0.35em below, unblurring over 260ms (ease-out), starting at 70ms. They never show at full strength together | `--ec-swap-distance`, `--ec-dur-press`, `--ec-dur-enter` |
| **Glide** (a selection moves within a group) | One indicator per group moves with `transform` to the chosen item, `--ec-dur-enter` ease-out. Jumps instantly for keyboard | `--ec-dur-enter` |
| **Roll** (a number changes) | `roll(el, text)`. Only changed digits move, up for more, down for less | `--ec-dur-enter` |
| **No** (error, limit) | `nudge(el)`. 3px shake, 320ms, once | — |

And for surfaces:

- Hover: colour/background only, `--ec-dur-hover`, gated to real pointers
  (`@media (hover: hover) and (pointer: fine)`).
- Notes open with `.ec-note` (grid rows ease open, text settles in).
- Panels that cross the screen (drawer, sheet, menu) use `--ec-dur-panel`
  (300ms) in, `--ec-dur-exit` out. Small things arriving (a corner card, a
  tray, a sticky bar) use `--ec-dur-enter` (260ms): the bigger the travel,
  the longer it gets, and nothing in the interface runs past 300ms.
- A picture easing up under the pointer is `--ec-dur-enter`, never the panel
  speed: hover answers at once.
- One celebration: saving to the wishlist. The heart beats and throws a
  ring and dots. Nothing else in the library does this; if everything
  celebrates, nothing does.
- A one-off reveal the first time something is seen (a timeline drawing, a
  signature being written, figures counting up) may run longer, because it
  happens once and nothing waits on it. It still scales with
  `--ec-time-scale`, staggers by about 60ms, and never replays by itself.
- Haptics are opt-in (`data-ec-haptics` on `<html>`, `<body>` or a
  section) and only for three moments: added to cart and saved to the
  wishlist get one 10ms tick (`haptic(el)`), and every `nudge` adds a short
  double pulse. Nothing else vibrates, there are no sounds, and reduced
  motion turns haptics off. Only Android has them; Safari has no vibration.
- Exits are always faster and quieter than entrances.
- A change caused by something moving happens when the movement gets there,
  not on a guess. The rewards bar's markers flip on the frame the eased fill
  reaches them (`easeInverse` works out when that is).
- Direction means something: forward/more moves up, back/less moves down,
  for both swaps and rolls.
- Anything that swaps between messages of different lengths reserves the
  tallest one's space (render every option invisibly in the same grid cell),
  so a longer message never pushes the page.
- Nothing animates on page load. Nothing animates in response to keyboard
  arrows or typing (the value just changes).
- Transitions name their properties. Never `transition: all`.
- Animate `transform` and `opacity`. The exceptions, each because nothing
  else can do the job and nothing around it moves: a note or line opening
  (`grid-template-rows`), an accordion row (measured `height`), the variant
  picker's ring changing size between options (`width`, `height` on an
  absolutely positioned element), and a stroke being drawn: a signature or
  a checkbox's tick (`stroke-dashoffset`, `clip-path`).
- Every `:hover` rule sits inside `@media (hover: hover)`, so a tap on a
  phone never leaves something stuck in its hover state. The one exception
  is the mega menu's no-JavaScript fallback, which opens on hover or focus.
- Reduced motion: every duration becomes 1ms. Nothing moves; spinners become
  words where there's room (add to cart) or a still ring where there isn't
  (search field, quick add). Spinners turn at `--ec-dur-spin`; it isn't
  zeroed, so each spinner sets `animation: none` itself.

## Behaviour

- Server-rendered markup is final: same boxes before and after JavaScript.
- Same attribute names everywhere: `value`, `min`, `max`, `step`, `name`,
  `disabled`, `state`, `data-size`.
- Events are `ec:<thing>:<verb>` and bubble. Native `input`/`change` still fire
  where a native control would fire them.
- Every change the shopper can't see happen is announced through the shared
  live region (`announce()`).
- Focus shows one ring, never two. Buttons, chips and rows use
  `--ec-focus-ring` at `--ec-focus-offset`. Fields (text, textarea, select,
  and capsules wrapping an input) darken their own border to the text colour
  and add `--ec-focus-halo` at offset 0, with no separate ring.

## Settings (theme editor)

Every block has the same Style group, in this order, with the same ids:
`size`, then colour overrides if the component has a fill, then
`custom_radius` + `radius`. Labels come before Behaviour, Behaviour before Style.
Spacing (`space_above`, `space_below`) is always last.

## Class prefixes

Each component's classes start with a prefix of its own, set on its root
(`class="ec ec-gr"`, then `ec-gr__field`). Two components with the same
prefix restyle each other when they share a page, so a new component needs
one nobody else uses. `npm run check` fails on a clash. A component may use
another's prefix only when one renders or imports the other, or when the
sharing is listed in `tools/check-prefixes.js` with the reason.

## Overriding a primitive

Every component renders `ec-core`, so `ec-tokens.css` can be linked again
after a component's own stylesheet, and a later link wins a tie. When a
component changes a primitive (`.ec-button`, `.ec-input`, `.ec-badge`,
`.ec-note`), scope the rule under the component's root class so it has the
higher specificity: `.ec-notify .ec-notify__submit`, not `.ec-notify__submit`.

## Sticky inside a section

`position: sticky` on an element inside a Shopify section does nothing: the
section's wrapper is its parent, and the wrapper is only as tall as the
element. Make the wrapper stick instead, from a `{% style %}` block:
`#shopify-section-{{ section.id }} { position: sticky; top: …; }`.
EC Section nav does this.

## Attribute names

`form.id` is not the form's id when the form has a field named `id` (every
product form does): use `form.getAttribute('id')`.

## Labels that change

A control must not change size when its label changes (Save / Saved, Copy
link / Link copied). Reserve the longer label's width: stack both labels
unseen in one grid cell (wishlist's `.ec-wl__sizer`), or a hidden
`::before` with `content: attr(data-sizer)` (share's copy link).

## Inverted surfaces

`--ec-color-fg` can be `currentColor`. An element that uses it as a
background must not also set `color`, or both become the same colour. Set
the text colour on a child (see EC Tooltip).

## Signature moments

The goal is the most polished and the most creative kit for Shopify
stores. Every component is calm at rest, in the theme's own colours and
the library's shapes. A short list of hero components also has one
memorable, physical response to the shopper. EC Endorsement and the
wishlist heart set the standard.

- **Depth**: `depth(host, card)` in ec-core.js tilts a card towards the
  pointer and lets its layers rise (`--ec-tilt-x`, `--ec-tilt-y`,
  `--ec-lift`, `--ec-light-x`, `--ec-light-y`). Use it only on hero
  surfaces. EC Promo code uses it; EC Endorsement has the same behaviour
  in its own script and should move onto the helper.
- **Not this**: fixed palettes (gold, rainbow), metallic or holographic
  surfaces, or dressing a control up as an object (a ticket, a stamp).
  All were tried on EC Promo code and rejected.
- Most components should have no signature moment. If everything moves,
  nothing stands out.

## Empty states

A section added in the theme editor must look like the gallery, not empty.

- Text, numbers, choices and buttons come from the preset (`npm run presets`
  copies the gallery's values in; links into the gallery's shop become
  `/collections/all`).
- Pictures, products and names the merchant hasn't chosen come from the
  `samples` component, the gallery's own photography and demo shop:
  - `{% render 'ec-placeholder', name: 'product-2', class: 'ec-ph' %}` for a
    picture frame with nothing chosen: a sample photo in the editor, Shopify's
    line drawing on the live store. `index` picks the photo, `kind` the set.
  - `{% render 'ec-sample', kind: 'product', index: n, field: 'title' %}` for
    a sample item's name, `price` (shop currency), `cents` or photo. Sets:
    `product` (apparel), `coffee` (food and drink), `collection`, `photo`
    (lifestyle, with article titles and excerpts). Match the set to the
    preset's copy, as the gallery does.
- Sample items (products, collections, articles, videos) appear in the editor
  only (`request.design_mode`). They aren't links and can't be added to a cart.
  Outside the editor the section stays hidden.
- A real product or article that has no image shows Shopify's line drawing
  (`{{ 'product-1' | placeholder_svg_tag: 'ec-ph' }}`), never a sample photo,
  which would look like that product's picture.
- `.ec-ph` (ec-tokens.css) makes either fill its frame.
- Check with the playground's /presets page: `?design=1` is the editor,
  `?design=0` the live store, `&source=gallery` the gallery's own content.
