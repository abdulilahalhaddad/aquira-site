// The page. Each of the four files holds all four pages; <html data-view> says
// which one shows. So every page is a real file that works with scripts
// blocked, and site.js can move between them without loading anything.

import { block, street, map, table } from "./pictures.mjs";

export const FILES = { home: "index.html", problem: "problem.html", approach: "approach.html", contact: "contact.html" };
const NAMES = { problem: "Problem", approach: "Approach", contact: "Contact" };

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Curly apostrophes, so the words can be typed plainly.
const text = (s) => esc(s).replace(/(\w)'(\w)/g, "$1’$2");

const long = (w) => `<h2 class="long-head">${text(w.headline)}</h2>
    <div class="long-body">
      ${w.paragraphs.map((p) => `<p>${text(p)}</p>`).join("\n      ")}
    </div>`;

export function page(view, { site, colors, home, contact, count }, words) {
  const titles = { home: site.name };
  for (const k in NAMES) titles[k] = `${NAMES[k]} – ${site.name}`;
  const litersPerSecond = Math.round((count.cubicMetersPerYear * 1000) / (365.25 * 24 * 3600) / 1000) * 1000;
  const link = (k, label, cls = "") => `<a${cls} href="${FILES[k]}" data-go="${k}"${cls === "" && k === view ? ' aria-current="page"' : ""}>${esc(label)}</a>`;

  return `<!doctype html>
<html lang="en" data-view="${view}" data-titles="${esc(JSON.stringify(titles))}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titles[view])}</title>
<meta name="description" content="${esc(site.description)}">
<link rel="preload" href="assets/fonts/bricolage.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/instrument-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/style.css">
<style>:root{--ground:${colors.background};--ink:${colors.ink}}</style>
<script>document.documentElement.classList.add("js")</script>
</head>
<body>
<div class="stage">
    ${block}
</div>
<header class="top">
  ${link("home", site.name, ' class="brand"')}
  <nav class="nav" aria-label="Pages">${Object.entries(NAMES).map(([k, label]) => link(k, label)).join("")}</nav>
</header>
<main class="views">
  <section class="view" data-for="home" tabindex="-1">
    <h1 class="headline">${text(home.headline)}</h1>
    <p class="subline">${text(home.line)}</p>
  </section>
  <section class="view" data-for="problem" tabindex="-1">
    <h1 class="sr">${NAMES.problem}</h1>
    <div class="count" data-count data-rate="${litersPerSecond}">
      <p class="count-figure"><span class="count-digits" data-count-live aria-hidden="true" hidden>0</span><span data-count-still>${text(count.still)}</span></p>
      <p class="count-says"><span data-count-live hidden>${text(words.problem.beside)}</span><span data-count-still>${text(count.stillBeside)}</span></p>
      <button type="button" class="count-pause" data-count-live hidden>Pause</button>
    </div>
    ${long(words.problem)}
    ${street}
  </section>
  <section class="view" data-for="approach" tabindex="-1">
    <h1 class="sr">${NAMES.approach}</h1>
    ${long(words.approach)}
    ${map}
  </section>
  <section class="view" data-for="contact" tabindex="-1">
    <h1 class="headline">${text(contact.headline)}</h1>
    <p class="subline">${text(contact.line)}</p>
  </section>
</main>
<p class="email"><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>
${table}
<script src="assets/site.js" defer></script>
<script src="assets/scene.js" defer></script>
<script src="assets/pictures.js" defer></script>
</body>
</html>
`;
}
