# Aquira site

Marketing site for Aquira (aquiralab.com): software that compares repeated vehicle-mounted ground-penetrating radar surveys to find underground water leaks.

## Layout
- `index.html` is the whole site. CSS, JS and inline SVG are all in this one file, and there is no build step or dependencies. The only external resource is Google Fonts (Bricolage Grotesque for display, Figtree for body).
- `CNAME` sets the custom domain `aquiralab.com`. Don't remove or rename it.
- Sections (by `id`): top, losses, change (canvas repeat-scan demo), energy (leak cost calculator), how, testing, team, faq, contact, references.

## Deploy
- GitHub Pages ("legacy" build) serves `main` from `/`. **Every push to `main` goes live.** We commit and push directly to `main`, so preview locally before pushing.
- Anything committed to the repo root is publicly served, so keep internal notes and drafts out of it.

## Local preview
```
python3 -m http.server 8000 --bind 127.0.0.1   # then open http://127.0.0.1:8000
```

## Conventions
- Design tokens live in `:root` CSS variables (white / navy `#0a1c44` / cobalt `#1549e6`). Reuse them rather than adding new colors.
- Claims cite numbered references (`<sup><a href="#ref-N">`) into the `#references` list. Keep the numbering in sync when you add or remove a citation.
- The page was originally exported from a Claude artifact. The `claude:search` meta tag and the final `<script type="module">` (`self.claude?.hot`) are artifact runtime leftovers and do nothing on the live site.
