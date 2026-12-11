# ecomcanvas

Add [ecomcanvas](https://ecomcanvas.com) components to a Shopify theme, with
everything they need, and keep them up to date.

Run these inside your theme folder (the one with `layout/` and `sections/`):

```bash
npx ecomcanvas add cart-drawer
```

```bash
npx ecomcanvas update
```

- `add <component ...>` copies them in with what they need.
- `update` brings everything this theme has from ecomcanvas up to date.
- `login` signs you in once for licensed components. It emails a code to the
  address you bought with. Or pass `--key ec_…` from your account page.
- `list`, `needs <component>`, `whoami`, `logout`.

A file you've edited is never replaced unless you pass `--force`. The CLI
knows which files you've edited from `.ecomcanvas.json`, a small record it
keeps in the theme folder. Commit it with the theme.

Options: `--theme <folder>`, `--dry-run`, `--force`, `--grant <ecg_…>` (the
24-hour link in a copied prompt), `--site <url>`.

Needs Node 18.17 or later. No dependencies.
