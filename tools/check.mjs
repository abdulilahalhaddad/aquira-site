#!/usr/bin/env node
// Screenshots every page at a range of screen sizes, into screenshots/, and
// checks each: nothing runs off the screen or scrolls sideways, no words
// collide or are covered, Home and Contact fit one screen.
// Needs `npm install` once, and `npx playwright install chromium`.
//
//   node tools/check.mjs                     everything
//   node tools/check.mjs --sizes 390x844     only these sizes (comma between)
//   node tools/check.mjs --pages problem     only these pages
//   node tools/check.mjs --reduced           reduced motion
//   node tools/check.mjs --nojs              scripts blocked (screenshots only)
//   node tools/check.mjs --noimg             pictures failing to load

import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build, DIST } from "./build.mjs";
import { FILES } from "../src/page.mjs";

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const list = (f, fallback) => (has(f) ? args[args.indexOf(f) + 1].split(",") : fallback);
const OUT = resolve(list("--out", [join(dirname(fileURLToPath(import.meta.url)), "../screenshots")])[0]);
const sizes = list("--sizes", ["360x640", "390x844", "844x390", "768x1024", "1024x768", "1280x720", "1440x900", "1920x1080", "2560x1440"]);
const pages = list("--pages", Object.keys(FILES));
const mode = ["--reduced", "--nojs", "--noimg"].filter(has).join("");

await build();
await mkdir(OUT, { recursive: true });
// Pages are opened from a small server of their own, as a browser would.
const { server, base } = await serve();
const browser = await chromium.launch();
const problems = [];

async function look(size) {
  const [width, height] = size.split("x").map(Number);
  const phone = Math.min(width, height) < 500;
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, reducedMotion: has("--reduced") ? "reduce" : "no-preference", javaScriptEnabled: !has("--nojs") });
  const page = await context.newPage();
  if (has("--noimg")) await page.route(/\.webp$/, (r) => r.abort());
  for (const view of pages) {
    const say = (text) => problems.push(`${view} ${size}: ${text}`);
    const onError = (e) => say(`script error: ${e}`);
    page.on("pageerror", onError);
    await page.goto(base + FILES[view], { waitUntil: "load" });
    if (!has("--nojs")) await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(OUT, `${view}-${size}${mode}.png`), fullPage: true });
    if (!has("--nojs")) (await page.evaluate(inspect, view)).forEach(say);
    page.off("pageerror", onError);
  }
  await context.close();
}
// Three sizes at a time.
const queue = [...sizes];
await Promise.all([1, 2, 3].map(async () => { while (queue.length) await look(queue.shift()); }));
await browser.close();
server.close();

console.log(`${sizes.length * pages.length} screenshots in ${OUT}`);
console.log(problems.length ? "Problems:\n  " + problems.join("\n  ") : has("--nojs") ? "Look at the screenshots: with scripts blocked nothing is checked." : "All checks passed.");
process.exitCode = problems.length ? 1 : 0;

async function serve() {
  const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp", ".woff2": "font/woff2" };
  const server = createServer(async (req, res) => {
    const file = join(DIST, new URL(req.url, "http://x").pathname);
    const body = await readFile(file).catch(() => null);
    if (body) res.writeHead(200, { "Content-Type": types[extname(file)] }).end(body);
    else res.writeHead(404).end();
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { server, base: `http://127.0.0.1:${server.address().port}/` };
}

// Runs in the page.
function inspect(view) {
  const issues = [];
  const de = document.documentElement;
  // Problem and Approach may scroll down the page (never sideways).
  const mayScroll = view === "problem" || view === "approach";
  const vw = innerWidth, vh = mayScroll ? Math.max(innerHeight, de.scrollHeight) : innerHeight;
  if (de.scrollHeight > vh + 1 || de.scrollWidth > vw + 1) issues.push(`page scrolls (${de.scrollWidth}x${de.scrollHeight} in ${vw}x${vh})`);
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  // Tight boxes around the actual lines of text, not the block they sit in.
  const textRects = (el) => {
    const out = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.textContent.trim()) continue;
      let p = n.parentElement, ok = true;
      while (p && p !== document.body) { if (!visible(p) || p.classList.contains("sr")) { ok = false; break; } p = p.parentElement; }
      if (!ok) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      // Glyph boxes are taller than the ink in them; trim so tight leading is not read as a collision.
      for (const r of range.getClientRects())
        if (r.width > 1 && r.height > 1) out.push({ left: r.left, right: r.right, top: r.top + r.height * 0.22, bottom: r.bottom - r.height * 0.22 });
    }
    return out;
  };
  const blocks = [];
  for (const sel of [".brand", ".nav", ".headline", ".subline", ".email", ".count-figure", ".count-says", ".long-head", ".long-body p"]) {
    document.querySelectorAll(sel).forEach((el, i) => {
      if (!visible(el)) return;
      const rects = textRects(el);
      if (!rects.length) return;
      const box = { l: Math.min(...rects.map((r) => r.left)), t: Math.min(...rects.map((r) => r.top)), r: Math.max(...rects.map((r) => r.right)), b: Math.max(...rects.map((r) => r.bottom)) };
      blocks.push({ name: sel + (i ? `[${i}]` : ""), el, box });
      if (box.l < -1 || box.t < -1 || box.r > vw + 1 || box.b > vh + 1) issues.push(`${sel} runs off the screen (${Math.round(box.l)},${Math.round(box.t)} to ${Math.round(box.r)},${Math.round(box.b)})`);
    });
  }
  for (let i = 0; i < blocks.length; i++)
    for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i], b = blocks[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.box.r, b.box.r) - Math.max(a.box.l, b.box.l);
      const h = Math.min(a.box.b, b.box.b) - Math.max(a.box.t, b.box.t);
      if (w > 2 && h > 2) issues.push(`${a.name} and ${b.name} overlap by ${Math.round(w)}x${Math.round(h)}`);
    }
  // Nothing the visitor needs may be hidden behind the picture.
  const stage = document.querySelector(".stage");
  if (stage) {
    stage.style.pointerEvents = "auto";
    stage.querySelectorAll("*").forEach((el) => (el.style.pointerEvents = "auto"));
    for (const b of blocks) {
      if (b.box.b > innerHeight) continue; // below the fold: cannot be probed
      const x = (b.box.l + b.box.r) / 2, y = (b.box.t + b.box.b) / 2;
      const hit = document.elementFromPoint(Math.min(vw - 1, Math.max(0, x)), Math.min(vh - 1, Math.max(0, y)));
      if (hit && stage.contains(hit)) issues.push(`${b.name} is covered by the picture`);
    }
    stage.style.pointerEvents = "";
    stage.querySelectorAll("*").forEach((el) => (el.style.pointerEvents = ""));
  }
  if ([...document.querySelectorAll(".nav a")].filter(visible).length !== 3) issues.push("the three choices are not all visible");
  const mail = [...document.querySelectorAll('a[href^="mailto:"]')].some(visible);
  if (mail !== (view === "contact")) issues.push(mail ? "the email is showing" : "the email is not showing");
  return issues;
}
