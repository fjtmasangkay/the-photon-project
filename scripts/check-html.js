#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const rootDir = process.cwd();
const cliArg = process.argv[2];

function resolveHtmlTarget() {
  if (cliArg) return path.resolve(rootDir, cliArg);
  const candidates = ["index.html", "index(6).html"];
  for (const name of candidates) {
    const full = path.join(rootDir, name);
    if (fs.existsSync(full)) return full;
  }
  return path.join(rootDir, "index.html");
}

function maskPreservingNewlines(text) {
  return text.replace(/[^\n]/g, " ");
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function formatVmSyntaxError(err) {
  const lines = String(err.stack || err.message || err).split("\n");
  const out = [];
  for (const ln of lines) {
    if (ln.trim().startsWith("at ")) break;
    out.push(ln);
  }
  return out.join("\n");
}

function checkCssBraces(cssText, startLine, relFile) {
  const errors = [];
  let depth = 0;
  let inComment = false;
  let quote = null;
  let line = startLine;

  for (let i = 0; i < cssText.length; i++) {
    const ch = cssText[i];
    const next = cssText[i + 1];

    if (ch === "\n") {
      line++;
      continue;
    }
    if (inComment) {
      if (ch === "*" && next === "/") {
        inComment = false;
        i++;
      }
      continue;
    }
    if (quote) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "/" && next === "*") {
      inComment = true;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth < 0) {
        errors.push(`${relFile}:${line} — Unexpected closing "}" in <style>`);
        depth = 0;
      }
    }
  }

  if (inComment) errors.push(`${relFile}:${startLine} — Unclosed CSS comment /* ... */`);
  if (depth > 0) errors.push(`${relFile}:${startLine} — Unclosed "{" in <style> (${depth} unclosed)`);
  return errors;
}

function run() {
  const htmlPath = resolveHtmlTarget();
  const relHtml = path.relative(rootDir, htmlPath) || path.basename(htmlPath);

  if (!fs.existsSync(htmlPath)) {
    console.error(`[ERROR] HTML file not found: ${relHtml}`);
    process.exit(1);
  }

  const html = fs.readFileSync(htmlPath, "utf8");
  const errors = [];
  const warnings = [];

  // 1. Check tag pairing for <script> and <style>
  const scriptOpenCount = (html.match(/<script\b/gi) || []).length;
  const scriptCloseCount = (html.match(/<\/script>/gi) || []).length;
  if (scriptOpenCount !== scriptCloseCount) {
    errors.push(`${relHtml} — Mismatched <script> tags (${scriptOpenCount} opening vs ${scriptCloseCount} closing)`);
  }

  const styleOpenCount = (html.match(/<style\b/gi) || []).length;
  const styleCloseCount = (html.match(/<\/style>/gi) || []).length;
  if (styleOpenCount !== styleCloseCount) {
    errors.push(`${relHtml} — Mismatched <style> tags (${styleOpenCount} opening vs ${styleCloseCount} closing)`);
  }

  // 2. Check inline <script> blocks with Node's vm.Script
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let inlineScriptsChecked = 0;
  const allScriptCode = [];
  let sMatch;

  while ((sMatch = scriptRe.exec(html)) !== null) {
    const attrs = sMatch[1] || "";
    const code = sMatch[2] || "";
    if (/\bsrc\s*=/i.test(attrs)) continue;
    if (/\btype\s*=\s*["']application\/(?:ld\+)?json["']/i.test(attrs)) continue;

    inlineScriptsChecked++;
    allScriptCode.push(code);

    const openTagLen = sMatch[0].indexOf(">") + 1;
    const startLine = lineNumberAt(html, sMatch.index + openTagLen);

    if (/\btype\s*=\s*["']module["']/i.test(attrs)) {
      warnings.push(`${relHtml}:${startLine} — Skipped ES module <script type="module"> in vm.Script check.`);
      continue;
    }

    try {
      new vm.Script(code, {
        filename: relHtml,
        lineOffset: startLine - 1
      });
    } catch (err) {
      errors.push(formatVmSyntaxError(err));
    }
  }

  // 3. Check inline <style> blocks
  const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let styleBlocksChecked = 0;
  let stMatch;
  while ((stMatch = styleRe.exec(html)) !== null) {
    styleBlocksChecked++;
    const openTagLen = stMatch[0].indexOf(">") + 1;
    const startLine = lineNumberAt(html, stMatch.index + openTagLen);
    errors.push(...checkCssBraces(stMatch[1] || "", startLine, relHtml));
  }

  // 4. Mask comments, scripts, and styles while preserving exact line numbers for HTML ID checks
  const maskedHtml = html
    .replace(/<!--[\s\S]*?-->/g, maskPreservingNewlines)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, maskPreservingNewlines)
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, maskPreservingNewlines);

  const staticIds = new Map();
  const idAttrRe = /\bid\s*=\s*(?:"([^"]+)"|'([^']+)')/gi;
  let idMatch;

  while ((idMatch = idAttrRe.exec(maskedHtml)) !== null) {
    const idVal = (idMatch[1] || idMatch[2] || "").trim();
    if (!idVal) continue;
    const ln = lineNumberAt(maskedHtml, idMatch.index);
    if (staticIds.has(idVal)) {
      errors.push(`${relHtml}:${ln} — Duplicate HTML id="${idVal}" (first defined at line ${staticIds.get(idVal)})`);
    } else {
      staticIds.set(idVal, ln);
    }
  }

  // 5. Check getElementById("...") / onEl("...", ...) references against static + dynamic script IDs
  const joinedScripts = allScriptCode.join("\n");
  const dynamicIdLiterals = new Set();
  const dynIdRe = /\bid\s*=\s*(?:["']([A-Za-z0-9_-]+)|\\["']([A-Za-z0-9_-]+))/g;
  let dynMatch;
  while ((dynMatch = dynIdRe.exec(joinedScripts)) !== null) {
    dynamicIdLiterals.add(dynMatch[1] || dynMatch[2]);
  }

  const refRe = /(?:document\.getElementById|onEl)\(\s*["']([A-Za-z0-9_-]+)["']/g;
  const seenMissing = new Set();
  let rMatch;
  while ((rMatch = refRe.exec(joinedScripts)) !== null) {
    const refId = rMatch[1];
    if (!staticIds.has(refId) && !dynamicIdLiterals.has(refId) && !seenMissing.has(refId)) {
      seenMissing.add(refId);
      warnings.push(`${relHtml} — JS references id="${refId}" which was not found in static HTML (ignore if optional/legacy).`);
    }
  }

  // 6. Also check api/verify.js (or any .js files in api/) if present
  const apiDir = path.join(rootDir, "api");
  let apiFilesChecked = 0;
  if (fs.existsSync(apiDir) && fs.statSync(apiDir).isDirectory()) {
    for (const file of fs.readdirSync(apiDir)) {
      if (!file.endsWith(".js")) continue;
      const fullApi = path.join(apiDir, file);
      const relApi = path.relative(rootDir, fullApi);
      const apiCode = fs.readFileSync(fullApi, "utf8");
      apiFilesChecked++;
      try {
        new vm.Script(`(function(exports, require, module, __filename, __dirname) {\n${apiCode}\n})`, {
          filename: relApi,
          lineOffset: -1
        });
      } catch (err) {
        errors.push(formatVmSyntaxError(err));
      }
    }
  }

  // Report summary
  console.log(`Checked ${relHtml}: ${inlineScriptsChecked} inline <script>, ${styleBlocksChecked} <style>, ${staticIds.size} HTML IDs` +
    (apiFilesChecked ? `, ${apiFilesChecked} api/*.js file(s)` : "") + ".");

  if (warnings.length > 0) {
    console.log(`\nWarnings (${warnings.length}):`);
    warnings.forEach((w) => console.log(`  [WARN] ${w}`));
  }

  if (errors.length > 0) {
    console.error(`\nErrors (${errors.length}):`);
    errors.forEach((e) => console.error(`\n[ERROR] ${e}`));
    process.exit(1);
  }

  console.log("\n[OK] No syntax errors or duplicate HTML IDs found.");
}

run();