# Aquira website

Aquira is working on finding hidden leaks in water networks from the surface. This is its four-page site. `README.md` says how to run it, what is where, and how to change things.

## Do not disturb the live site
- `index.html` and `CNAME` at the top level are what aquiralab.com serves now, by GitHub Pages from `main`. **Every push to `main` goes live.** Leave both files alone until asked to put the new site live.
- The repository is public: anything pushed can be read by anyone.

## How it is built
- `tools/build.mjs` has no dependencies. It writes four real files, each holding all four pages; `<html data-view>` picks one. So pages work with scripts blocked, and `src/site.js` can switch between them without a load.
- Words live only in `words/*.md` and `content.mjs`, never in `src/`. The words in `words/` are settled: do not reword them unasked.
- Pictures are cut out, so the background is one setting (`colors` in `content.mjs`). `src/scene.js` draws them with WebGL over an ordinary `<img>`, which stays if anything fails.
- After changing layout run `npm run check` and look at the screenshots, phone sizes included.

## Rules
- Say what Aquira **is working on**; never "we detect", "our system", accuracy figures, stage or time words, or named customers and markets. American spelling, metric units.
- No footnotes and no footer on the pages. Where each claim comes from is recorded privately, outside this repository; do not add sourcing notes here.
- What the number on Problem means stands beside it, not in the text.
- The email is on Contact only.
- Home and Contact fit one screen. Problem and Approach scroll down when the screen is too small, never sideways.
- A different picture on each page. They are plainly drawn, with no text in them, nothing that looks like instrument output or a real measurement, and no device shown as Aquira's. What they show must make physical sense: a main runs along under its road.
- When a picture has a flaw, generate it again; do not retouch it by hand.
- Movement answers the visitor's pointer. Honor `prefers-reduced-motion`.
- The look should suit government utilities: calm and clear before clever.
