# KRD translations

- **en.json** – English (reference). All keys used across the site.
- **ku.json** – Kurdish. Edit this file to change or add Kurdish translations. Same keys as `en.json`; replace the values with your Kurdish text.

The language switcher (EN / KU) in the navbar loads the chosen locale and applies it to every element that has a `data-i18n="key"` attribute. The choice is saved in the browser and reused on other pages.

To add a new translatable string:
1. Add a new key and value in both `en.json` and `ku.json`.
2. In your HTML, add `data-i18n="your.key"` to the element that should show that text.
