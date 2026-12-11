# EC Date picker

`<ec-date-picker>`: a date field with its own calendar. A building block:
use it for a delivery day, an event date, a booking, a start date.

## Install

Needs `core`. Copy `ec-date-picker.js` and `ec-date-picker.css` to
`assets/`, `ec-date-picker.liquid` to `snippets/` and
`block.ec-date-picker.liquid` to `blocks/ec-date-picker.liquid`.

## Three ways to use it

**As a block** on the product page. Give it a "Name on the order" and the
date goes on the order line, as `Delivery date: 2026-12-03`.

**In your own form**, with a `name`:

```liquid
{% render 'ec-date-picker', label: 'Event date', name: 'contact[Event date]', lead_days: 7 %}
```

**Attached to a form elsewhere**, with `form`. EC Cart drawer's Delivery
date block wraps this picker and saves the date to the cart.

Parameters: `label`, `hint`, `name`, `value`, `lead_days`, `window_days`
(or `min` and `max` as dates), `closed_days` ("Sunday, Saturday"),
`blackout_dates` (one per line), `week_start` (`monday` or `sunday`),
`required`, `form`, `attach` (`'product'`), `options` (wording), `id`.

**Inside another component's form**, where that component draws the label
and the error: leave `label` out and pass `labelled_by` (the label's id),
`described_by` (a hint's or error's id), `disabled` (it follows the field if
a script enables it) and `placeholder` (what the empty field says). EC
Product options, EC Gift recipient and EC Results timeline use it this way,
so every date field in the library is this one.

## Which days can be chosen

From `lead_days` after today, for `window_days`, leaving out the weekdays
in `closed_days` and the dates in `blackout_dates`. Days that can't be
chosen are dimmed and can't be picked, by pointer or keyboard, so a wrong
date never reaches the form.

## How it feels, and why

- **Opening**: the calendar grows slightly from the field it belongs to,
  and leaves faster than it arrives.
- **Changing month** with the arrows slides the days the way you went, so
  forward and back feel different. From the keyboard it doesn't move at
  all: keys are fast and the calendar keeps up.
- **Choosing**: the ring glides from the day it was on to the day you
  pick, then the calendar closes and the field shows "Thu 3 December".
- Every month is six rows tall, so the calendar never changes height.

## Behaviour

- Underneath is a real `<input type="date">` holding `YYYY-MM-DD`. Forms,
  validation and anything listening for `change` on it keep working.
- **Without JavaScript** that native field is what the shopper uses.
- Month and weekday names come from the page's language.
- Opens above the field when there's no room below, and stays on screen
  sideways. Closes on Escape, a click outside, or focus leaving.
- Today has a dot. "Clear" appears once a date is chosen, unless one is
  required.
- `element.value`, `element.allows(date)`, `element.open()`,
  `element.close()`, `element.warn()`; events `ec:date:change`,
  `ec:date:open`, `ec:date:close`.

## Keyboard

Arrows move a day or a week, Page Up and Page Down a month, Home and End
to the ends of the week, Enter or Space chooses, Escape closes and returns
to the field. Days that can't be chosen are skipped.

## Accessibility

The field is a button named by its label and its value. Each day is a
button with its full date as its name ("Thursday 3 December 2026"), plus
"today" or "not available". The chosen day is `aria-pressed`. Days are
44px on touch screens.

## Known limits

- One date, not a range.
- The window is worked out in the shop's timezone when the page is made; a
  page cached overnight can offer yesterday's earliest day.
- It records a date. It doesn't know stock, capacity or carrier schedules.
- Not yet tried inside a real Shopify theme's product form.
