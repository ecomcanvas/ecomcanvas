# EC Cart drawer

`<ec-cart-drawer>`: a side panel (a bottom sheet on phones) where lines arrive
and leave smoothly, quantities change in place, totals roll, and an empty cart
still looks designed.

## Install

Run `npx ecomcanvas add cart-drawer` in the theme folder: it brings
`core`, `quantity-stepper`, `rewards-bar` and the optional add-ons the
drawer can show (upsell, gift wrap, discount code and the rest). Or copy
by hand:

| File | Goes to |
|---|---|
| `ec-cart-drawer.js`, `ec-cart-drawer.css` | `assets/` |
| `section.ec-cart-drawer.liquid` | `sections/ec-cart-drawer.liquid` |

In the theme editor, add **EC Cart drawer** to the **header or footer group**
so it's on every page. Then set the theme's own cart to open as a page
(Dawn: Theme settings → Cart → Cart type → Page; Horizon: Cart → Cart type →
Page) so only one drawer opens.

## Opening

- After anything is added with **EC Add to cart** (unless that button is set
  to "Stay on page").
- When the theme's cart icon is clicked. Dawn's `#cart-icon-bubble`, Horizon's
  `.header-actions__cart-icon`, any link to `/cart`, and anything with
  `data-ec-cart-open` are detected. Override with the **Open from** setting.
- From code: `document.querySelector('ec-cart-drawer').open()`.

## Behaviour

- Built on a modal `<dialog>`: the page behind is inert, focus stays inside,
  Escape closes, and focus returns to whatever opened it. Page scroll is locked
  without the page shifting sideways.
- Contents come from the drawer's own section through the Section Rendering
  API, then are compared line by line: new lines open a gap and settle in;
  removed lines fade, then the gap closes; changed prices and quantities roll.
- Quantity changes use the stepper and go to Shopify once you pause (350ms),
  so several taps make one request. The price dims until Shopify confirms. If
  Shopify refuses, the quantity goes back and that line explains why; the note
  stays until that line changes again.
- Remove is instant: the line leaves straight away and comes back, with a note,
  only if Shopify refuses.
- Lines added while the drawer was closed get a brief highlight when it opens.
- Phones (≤ 640px): a bottom sheet up to 88% of the screen; drag the header
  down to dismiss.
- Optional **note** (Let shoppers add a note): a "Add a note" row above the
  subtotal opens a text box for gift messages or delivery instructions. It's
  saved to the cart note when the shopper pauses typing (700ms) or leaves the
  field, with a small Saving… / Saved status beside the heading; errors show
  there too. Without JavaScript the note still submits with checkout.
- Optional **discount code field** (needs `discount-code`): codes from your
  admin, shown as chips with what each saves. The subtotal is
  `cart.total_price`, so it shows the price after order discounts.
- Optional **shipping estimator** (needs `shipping-estimate`): real rates for
  a country and postcode, re-checked as the cart changes.
- Optional **add-ons**: suggestions under the lines (needs `cart-upsell`) and
  a gift wrap parcel above the subtotal (needs `gift-wrap`). Each updates itself
  from the drawer's re-render through `syncFrom()`; any element inside the
  drawer with `data-ec-cd-region` and a `syncFrom(fresh, { animate })` method
  gets the same treatment.
- Optional **blocks**: Delivery date (needs `delivery-date` and
  `date-picker`), Donation (needs `donation`) and Terms checkbox (needs
  `checkbox`). Add them to the section like the reward tiers; each has its
  own settings.
- Optional **save for later** (needs `save-for-later`): a button on each
  line and a saved list under the cart, kept in the shopper's browser.
- Optional **savings line** (needs `cart-savings`): "You're saving £42.00"
  under the subtotal, sale reductions plus discounts.
- Every change is announced to screen readers ("Globe Runner Cap, quantity 3.
  Subtotal £156.00.", "Removed Linen Overshirt.").

## Undo remove

When a line is removed, a slim row opens where it was: "Removed Linen
Overshirt." and **Undo**. Both the drawer and EC Cart page have it.

- **Undo** adds the line again through Shopify with the same variant,
  quantity, line item properties (engraving text, gift flags) and
  subscription plan. If Shopify refuses (it sold out meanwhile), the row
  says why.
- The row stays for 6 seconds. The hairline under it drains as the time
  runs out, and waits while the pointer or keyboard focus is on the row.
- Keyboard: if focus was on the line when it was removed, it moves to
  Undo; after Undo it moves to the returned line's Remove button. Screen
  readers hear "Removed …" and "… is back in your cart."
- It also works when the last line is removed: the row sits above the
  empty state.
- Change the time, or turn it off, on the element in the section file:
  `undo="10"`, or `undo="0"`. The words are `data-label-undo` and
  `data-label-restored` beside it. They aren't theme editor settings,
  because EC Cart page is at Shopify's limit of 40.
- Emits `ec:cart:undo` (`{ item }`).
- The line comes back wherever Shopify puts a newly added line, which may
  not be where it was. A line set aside with Save for later has no undo
  row; it's in the saved list.

## The landing

The drawer's signature moment. When something is added with EC Add to
cart, Quick add, a bundle or Shop the look, the drawer opens and the
product's picture flies from the button that was pressed and lands in its
line.

- It lifts out of the button, small, grows as it rises, then travels across
  and settles into place. The path bends like a toss. 420 to 640ms,
  longer for a longer trip.
- A new line keeps its picture's place empty until it lands, then the
  picture settles with a small bounce. If the line was already in the cart,
  its picture stays and the flying copy melts into it.
- Adds made inside the drawer land too: a suggestion (EC Cart upsell)
  flies from its row's picture, and gift wrap (EC Gift wrap) from its parcel.
- Works the same in the phone sheet.
- Nothing flies under reduced motion, when the drawer is set not to open on
  add, or for adds made inside the drawer (suggestions, gift wrap): those
  lines simply open in place.
- Transform and opacity only. The copy lives in the dialog's own layer and
  is removed when it lands.

## Settings

| Group | Settings |
|---|---|
| Labels | Title, Subtotal, Note under subtotal, Checkout button, Remove, Empty heading / text / link, Close and Item removed (screen readers) |
| Rewards | Empty cart, On the way, Every tier reached, Tier reached (screen readers), Small burst. Plus **Tier** blocks (Spend at least, Reward, Icon); no tiers, no bar |
| Behaviour | Open when something is added (on), Open from (CSS selector), Let shoppers add a note (off), Note heading and placeholder |
| Add-ons | Suggest these products, Suggestions at once (2), heading, button; Gift wrap product, Gift wrap text |
| Style | Custom corner radius |

## Events

| Event | When |
|---|---|
| `ec:drawer:open`, `ec:drawer:close` | After opening; after the close animation |

It also listens for `ec:cart:updated` from any component and refreshes itself.

## Methods

`open(opener?)`, `close()` (returns a promise), `isOpen`, `sectionId`.

## Known limits

- Discounts and upsells aren't shown; that's later work.
- Selling plans and line properties are kept but not displayed on the line.
- With the theme's own drawer still enabled, both may open.

## Shared with EC Cart page

- `ec-cart-line.liquid` (one line) and `ec-cart-extras.liquid` (the optional
  rows) are snippets: copy both to `snippets/`. EC Cart page renders the
  same two.
- `ec-cart-drawer.js` exports `EcCartLines`, the line logic (quantities,
  remove, totals, applying a fresh render) that both elements extend.
- On a page that has EC Cart page, the drawer stands down: it doesn't open
  on a click of the cart icon or after an add.
- An older answer from Shopify can no longer bring back a line the shopper
  has just removed.

## Without Pro

- Gift picker (`gift-picker`)
- Gift wrap (`gift-wrap`)
- Gift message (`gift-message`)
- Donation (`donation`)
- Delivery date (`delivery-date`)
- Discount code (`discount-code`)
- Shipping estimate (`shipping-estimate`)
- Cart upsell (`cart-upsell`)
- Save for later (`save-for-later`)
- Cart savings (`cart-savings`)
- Checkbox (a plain one until then) (`checkbox`)

These come with Pro. Until then each has a placeholder from
`components/pro-placeholders/`, which the CLI adds for you. The component
works without them.
