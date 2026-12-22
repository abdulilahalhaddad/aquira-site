# Aquira website

Four pages: Home, Problem, Approach and Contact.

```
npm start
```

builds the site and serves it at http://localhost:4173, with a second address for a phone on the same network. While it runs, saving a file refreshes the page. It needs Node 20 or later and nothing else.

## Changing things

| To change | Edit |
|---|---|
| The words of Problem and Approach, headlines included | [`words/problem.md`](words/problem.md), [`words/approach.md`](words/approach.md) |
| The words of Home and Contact, the email, the colors, the figure the number runs on | [`content.mjs`](content.mjs) |
| The layout | `src/style.css` |
| A picture | `pictures/`, then `tools/make-pictures.py` (see below) |

## What is where

- `words/`, `content.mjs`: everything the site says.
- `src/`: the page (`page.mjs`), its pictures and their descriptions (`pictures.mjs`), the styles, and the scripts. `site.js` moves between pages and runs the number, `scene.js` makes a picture answer the pointer, `pictures.js` says what each one does.
- `assets/`: the fonts and pictures the pages load.
- `pictures/`: the original drawings, each with a record of the prompt that made it.
- `tools/`: build, local server, checks, and the two picture tools.
- `dist/`: the built site. Made by `npm start` or `npm run build`, not committed.

## Checking

```
npm install && npx playwright install chromium     # once
npm run check
```

Takes a screenshot of every page at nine screen sizes, into `screenshots/`, and checks that nothing is cut off, collides or scrolls sideways. `node tools/check.mjs --reduced`, `--nojs` and `--noimg` do the same with reduced motion, with scripts blocked, and with the pictures failing to load.

## Pictures

`tools/generate-picture.py` draws one with OpenAI's image API (the key is read from the environment and never stored). `tools/make-pictures.py` cuts the drawings out of their background and writes what the pages load. The site itself never calls the API.

## Publishing

GitHub Pages hosts the site at aquiralab.com. `.github/workflows/publish.yml` builds every push, on any branch, so a build that fails shows up on GitHub. A push to `main` is also published, usually within a few minutes.

This needs two things set by the repository's owner, under Settings > Pages: Source is "GitHub Actions", and the custom domain is `aquiralab.com`.

Until this branch is merged into `main`, the live site is the old page: `index.html` and `CNAME` at the top level. Once the new site is live nothing uses those two files, and they can be deleted.
