#!/usr/bin/env node
/**
 * Add a cache-busting ?v= stamp to CSS/JS tags in docs/index.html and to
 * relative ES module imports in docs/*.js. Run before each GitHub Pages
 * deploy: `npm run stamp`. Pass a stamp to reuse one, otherwise a UTC
 * timestamp is used (the next commit hash is not known yet).
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function defaultStamp() {
  const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  try {
    const sha = execSync("git rev-parse --short=7 HEAD", { cwd: root, encoding: "utf8" }).trim();
    return `${sha}-${now}`;
  } catch {
    return now;
  }
}

const stamp = (process.argv[2] || defaultStamp()).replace(/[^A-Za-z0-9._-]/g, "");
if (!stamp) {
  console.error("Refusing an empty asset stamp.");
  process.exit(1);
}

const htmlPath = path.join(root, "docs/index.html");
const htmlAssets = ["styles.css", "config.js", "app.js"];
let html = fs.readFileSync(htmlPath, "utf8");
for (const file of htmlAssets) {
  const escaped = file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`((?:href|src)=")${escaped}(?:\\?v=[^"]*)?(")`, "g");
  const next = html.replace(re, `$1${file}?v=${stamp}$2`);
  if (next === html) {
    console.error(`No href/src for ${file} in docs/index.html`);
    process.exit(1);
  }
  html = next;
}
fs.writeFileSync(htmlPath, html);

const importRe = /from (["'])(\.\/(?:api|state|scoring)\.js)(?:\?v=[^"']*)?\1/g;
const jsFiles = ["docs/app.js", "docs/api.js", "docs/state.js"];
for (const rel of jsFiles) {
  const file = path.join(root, rel);
  const source = fs.readFileSync(file, "utf8");
  let count = 0;
  const next = source.replace(importRe, (_, quote, specifier) => {
    count += 1;
    return `from ${quote}${specifier}?v=${stamp}${quote}`;
  });
  if (!count) {
    console.error(`No relative module imports to stamp in ${rel}`);
    process.exit(1);
  }
  fs.writeFileSync(file, next);
}

console.log(`Stamped docs assets with v=${stamp}`);
