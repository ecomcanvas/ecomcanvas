# Samples

Photos, names and prices from the gallery's demo shop, for the theme editor.
When a merchant adds a section and hasn't chosen products, collections or
pictures yet, the section shows these so it looks as it does in the gallery.
Shoppers never see them: outside the editor a missing picture shows
Shopify's line drawing, and a section with nothing chosen stays hidden.

Installed automatically with any section that uses them.

- `ec-sample.liquid`: a sample photo, name or price (`kind`, `index`, `field`).
  Prices use the shop's currency.
- `ec-placeholder.liquid`: for a picture the merchant hasn't chosen; a sample
  photo in the editor, Shopify's placeholder on the live store.
- `ec-sample-*.jpg`: 15 photos, about 1.6MB in all, loaded only in the editor.
