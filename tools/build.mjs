#!/usr/bin/env node
// Builds the site into dist/: four pages and their assets. No dependencies.
//   node tools/build.mjs

import { readFile, writeFile, mkdir, rm, cp } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const DIST = process.env.AQUIRA_DIST ? resolve(process.env.AQUIRA_DIST) : join(ROOT, "dist");

export async function build() {
  const t0 = Date.now();
  // In a fresh process, content.mjs and page.mjs are read as they are now; the
  // local server starts one for every rebuild.
  const content = await import(pathToFileURL(join(ROOT, "content.mjs")).href);
  const { page, FILES } = await import(pathToFileURL(join(ROOT, "src/page.mjs")).href);
  const words = {
    problem: await read("problem", ["Beside the number", "Headline", "Text"]),
    approach: await read("approach", ["Headline", "Text"]),
  };

  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });
  await cp(join(ROOT, "assets"), join(DIST, "assets"), { recursive: true });
  for (const f of ["style.css", "site.js", "scene.js", "pictures.js"]) await cp(join(ROOT, "src", f), join(DIST, "assets", f));
  for (const [view, file] of Object.entries(FILES)) await writeFile(join(DIST, file), page(view, content, words));
  return Date.now() - t0;
}

// Reads words/NAME.md: "## Part" lines name the parts, blank lines separate
// paragraphs, and <!-- notes --> are left out.
async function read(name, parts) {
  const source = (await readFile(join(ROOT, "words", name + ".md"), "utf8")).replace(/<!--[\s\S]*?-->/g, "");
  const found = {};
  for (const chunk of source.split(/^##[ \t]*/m).slice(1)) {
    const [title, ...rest] = chunk.split("\n");
    found[title.trim().toLowerCase()] = rest.join("\n").split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
  }
  for (const p of parts) if (!found[p.toLowerCase()]?.length) throw new Error(`words/${name}.md: the part "## ${p}" is missing or empty`);
  return { beside: (found["beside the number"] || []).join(" "), headline: found.headline.join(" "), paragraphs: found.text };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(`built in ${await build()} ms`);
  } catch (e) {
    console.error(`build failed: ${e.message}`);
    process.exit(1);
  }
}
