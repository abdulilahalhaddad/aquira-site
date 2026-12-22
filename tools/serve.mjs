#!/usr/bin/env node
// Builds the site, serves it on this computer and the local network, and when
// something is saved, rebuilds it and refreshes open pages.
//   node tools/serve.mjs [port]

import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { watch } from "node:fs";
import { extname, join, normalize, resolve, dirname, sep } from "node:path";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
import { DIST } from "./build.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.argv[2] || process.env.PORT || 4173);
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".webp": "image/webp", ".woff2": "font/woff2" };

// Added to pages by this server only; the built files do not have it.
const open = new Set();
const REFRESH = '<script>new EventSource("/__built").onmessage=function(){location.reload()}</script>';

const rebuild = () =>
  new Promise((done) =>
    execFile(process.execPath, [join(ROOT, "tools/build.mjs")], (err, out, problem) => {
      console.log((err ? problem : out).trim());
      if (!err) for (const res of open) res.write("data: built\n\n");
      done();
    })
  );
await rebuild();

let timer;
for (const p of ["content.mjs", "words", "src", "assets"])
  watch(join(ROOT, p), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(rebuild, 120);
  });

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path === "/__built") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" }).write(":\n\n");
    open.add(res);
    req.on("close", () => open.delete(res));
    return;
  }
  const file = normalize(join(DIST, path.endsWith("/") ? path + "index.html" : path));
  try {
    if (!file.startsWith(DIST + sep)) throw new Error("outside the site");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(extname(file) === ".html" ? body + REFRESH : body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
  }
}).listen(PORT, "0.0.0.0", () => {
  console.log(`\n  On this computer:   http://localhost:${PORT}/`);
  for (const list of Object.values(networkInterfaces()))
    for (const n of list || [])
      if (n.family === "IPv4" && !n.internal) console.log(`  On your phone:      http://${n.address}:${PORT}/   (same network)`);
  console.log("\n  Ctrl-C to stop.\n");
});
