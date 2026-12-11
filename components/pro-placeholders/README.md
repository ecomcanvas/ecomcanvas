# Pro placeholders

Some free components can use Pro ones: the cart drawer shows Gift picker if
it's there, the product card shows Quick add. Shopify needs every snippet a
theme renders to exist, so these stand in for the Pro files. Most show
nothing; Price, Checkbox and Range slider show a plain version.

The CLI adds the ones a component needs. Copying by hand, put these with the
rest: `.liquid` files in `snippets/`, `.js` files in `assets/`.

With a licence, `npx ecomcanvas add <name>` (or `npx ecomcanvas update`)
replaces each one with the real file. See https://ecomcanvas.com/pricing.
