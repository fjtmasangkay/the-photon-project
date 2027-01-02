"use strict";

const fs = require("fs");
const path = require("path");
const { minify: minifyJs } = require("terser");
const CleanCSS = require("clean-css");
const { minify: minifyHtml } = require("html-minifier-terser");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

function fmtKb(bytes) {
  return (bytes / 1024).toFixed(1) + " KB";
}

function pctSaved(before, after) {
  return before > 0 ? (((before - after) / before) * 100).toFixed(1) + "%" : "0%";
}

async function build() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  // 1. Minify HTML (keep removeRedundantAttributes: false so CSS attribute selectors stay safe)
  const htmlPath = path.join(ROOT, "index.html");
  const htmlSrc = fs.readFileSync(htmlPath, "utf8");
  const htmlMin = await minifyHtml(htmlSrc, {
    collapseWhitespace: true,
    removeComments: true,
    removeRedundantAttributes: false,
    removeEmptyAttributes: false,
    minifyJS: true,
    minifyCSS: true
  });
  fs.writeFileSync(path.join(DIST, "index.html"), htmlMin, "utf8");

  // 2. Minify CSS (level 1 preserves modern selectors like :has() and cascade order)
  const cssSrcPath = path.join(ROOT, "css", "styles.css");
  const cssSrc = fs.readFileSync(cssSrcPath, "utf8");
  const cssOut = new CleanCSS({ level: 1 }).minify(cssSrc);
  if (cssOut.errors && cssOut.errors.length) {
    throw new Error("CSS minification failed: " + cssOut.errors.join("; "));
  }
  fs.mkdirSync(path.join(DIST, "css"), { recursive: true });
  fs.writeFileSync(path.join(DIST, "css", "styles.css"), cssOut.styles, "utf8");

  // 3. Minify all JS files under js/ (toplevel stays false so global scripts still share symbols)
  const jsFiles = walkFiles(path.join(ROOT, "js")).filter(function(f) {
    return f.endsWith(".js");
  });
  let jsRawBytes = 0;
  let jsMinBytes = 0;

  for (const file of jsFiles) {
    const rel = path.relative(ROOT, file);
    const src = fs.readFileSync(file, "utf8");
    const res = await minifyJs(src, { compress: true, mangle: true });
    if (!res || typeof res.code !== "string") {
      throw new Error("JS minification failed: " + rel);
    }
    const dest = path.join(DIST, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, res.code, "utf8");
    jsRawBytes += Buffer.byteLength(src, "utf8");
    jsMinBytes += Buffer.byteLength(res.code, "utf8");
  }

  // 4. Copy static assets & root metadata files
  const assetsSrc = path.join(ROOT, "assets");
  if (fs.existsSync(assetsSrc)) {
    fs.cpSync(assetsSrc, path.join(DIST, "assets"), { recursive: true });
  }
  ["robots.txt", "sitemap.xml"].forEach(function(name) {
    const p = path.join(ROOT, name);
    if (fs.existsSync(p)) fs.copyFileSync(p, path.join(DIST, name));
  });

  const htmlRaw = Buffer.byteLength(htmlSrc, "utf8");
  const htmlOutBytes = Buffer.byteLength(htmlMin, "utf8");
  const cssRaw = Buffer.byteLength(cssSrc, "utf8");
  const cssOutBytes = Buffer.byteLength(cssOut.styles, "utf8");

  console.log("Build complete -> dist/");
  console.log("  HTML : " + fmtKb(htmlRaw) + " -> " + fmtKb(htmlOutBytes) + " (-" + pctSaved(htmlRaw, htmlOutBytes) + ")");
  console.log("  CSS  : " + fmtKb(cssRaw) + " -> " + fmtKb(cssOutBytes) + " (-" + pctSaved(cssRaw, cssOutBytes) + ")");
  console.log("  JS   : " + fmtKb(jsRawBytes) + " -> " + fmtKb(jsMinBytes) + " (-" + pctSaved(jsRawBytes, jsMinBytes) + ") [" + jsFiles.length + " files]");
}

build().catch(function(err) {
  console.error(err);
  process.exit(1);
});