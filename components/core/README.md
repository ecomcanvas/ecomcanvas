# ecomcanvas core

Shared by every component. Install once per theme.

| File | Goes to | What it is |
|---|---|---|
| `ec-tokens.css` | `assets/` | `--ec-*` tokens, focus ring, roll styles, reduced motion |
| `ec-theme-bridge.css` | `assets/` | Maps Dawn and Horizon variables onto the tokens |
| `ec-core.js` | `assets/` | Cart adapter, motion helpers, live region, number roll |
| `ec-core.liquid` | `snippets/` | Loads the two stylesheets; each component renders it |

Components import `ec-core.js` themselves, so it isn't loaded with a script tag.

**Read `SYSTEM.md` before building or changing a component.** It sets the
sizes, spacing, shapes, colours and the four movements every component uses,
so the library feels like one thing.

## Tokens

Each colour, the radius and the success/warning/error colours resolve in this
order: per-instance override (`--ec-*-override`, set from settings), then the
theme (`--ec-theme-*`, from the bridge), then a built-in default. Text colour
and font are always inherited.

Durations are named by purpose: `--ec-dur-press` 100ms, `-hover` 150ms,
`-exit` 180ms, `-enter` 260ms, `-panel` 380ms, all scaled by
`--ec-time-scale`. Easings: `--ec-ease-out`, `--ec-ease-in`,
`--ec-ease-in-out`, `--ec-ease-spring`. Control sizes (`data-size` sm/md/lg)
set `--ec-control-height`, `-padding`, `-gap`, `-font` and `-icon`.

Shared primitives: `.ec-press` (press feel), `.ec-note` (note under a control),
`.ec-status` (inline status; `data-tone` success, warning, error), `.ec-button` (+ `.ec-button__label`; primary,
`data-variant` secondary or outline), `.ec-input` (text field, 16px on touch)
and `.ec-badge` (`data-tone` sale, warning, muted).

## Motion helpers

```js
import { swap, roll, nudge, note, announce, haptic } from './ec-core.js';
swap(outgoingEl, incomingEl)   // replace content in place
roll(el, '£104.00')            // roll changed digits
nudge(el)                      // "no": errors and limits
note(noteEl, 'Only 3 left', { tone: 'error' })  // open/close a .ec-note
announce('Added to your cart.')                 // live region
haptic(el, 'success')          // 10ms tick ('error': double pulse); opt-in
```

Haptics stay off until the theme adds `data-ec-haptics` to `<html>`,
`<body>` or a section (`data-ec-haptics="off"` turns them off inside one).
Then `cart.add` and wishlist saves tick and `nudge` pulses. Android only.

## Cart adapter

`window.ecomcanvas.cart` (also the `cart` export):

```js
cart.get()                                   // → Shopify cart JSON
cart.add([{ id, quantity, properties? }], { sections? })   // → { cart, added, sections }
cart.change({ key, quantity }, { sections? })               // → { cart, sections }
cart.remove(key)
cart.updateNote('Gift message')            // → { cart }; fires ec:cart:updated with source 'note'
cart.shippingRates({ country: 'GB', zip: 'E2 7DJ' }) // → [{ name, price, delivery_days }]
cart.discounts(['WELCOME10'], { sections }) // replaces the cart's codes → { cart, sections }; check cart.discount_codes[].applicable
cart.attributes({ 'Gift message': 'Hi' })      // saves cart attributes (shown on the order); '' removes one
cart.renderSections(['section-id'])          // → { 'section-id': html }
```

Requests run one at a time. Failures reject with a `CartError`
(`code`: `sold_out` · `limit` · `network` · `unknown`, plus a readable `message`).
Every successful change fires `ec:cart:updated` on `document` with
`{ cart, sections, source }`, and nudges the theme's own cart UI: Dawn's
`cart-icon-bubble` section and pubsub, and Horizon's `shopify:cart:lines-update`.

To mock it, set `window.ecomcanvas = { transport }` before any component loads.
A transport has `getCart`, `add`, `change` and `renderSections`; see
`playground/mock-adapter.js`.

### Separate stores on one page

Previews put several demos on one page. Wrap each in
`data-ec-store="name"` and its components get their own cart and wishlist:
they call `cart.for(this)`, which returns that store's cart, and cart events
carry `store` so listeners elsewhere ignore them (`sameStore(el, event)`).
Their `ec:cart:updated` doesn't nudge the theme's own cart. A transport
can give each store its own state with `transport.for(name)`. A theme never
sets the attribute, so everything there shares the one cart as before.

## Known limits

- Relative module imports between assets drop Shopify's `?v=` cache-busting
  query on `ec-core.js`. Revisit with an import map.
- The Horizon cart-icon sync relies on Horizon reading `event.promise` from
  `shopify:cart:lines-update`, which is how it works at the time of writing.
