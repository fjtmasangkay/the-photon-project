"use strict";

function setupLabCompound() {
    // 1. Compound Finder
    let lastCompoundRecord = null;

    function extractDtxsid(rootSections) {
      if (!Array.isArray(rootSections) || !rootSections.length) return "";

      const namesSec = findPugSectionFlexible(rootSections, ["Names and Identifiers"]);
      const otherIdSec = namesSec && Array.isArray(namesSec.Section)
        ? findPugSectionFlexible(namesSec.Section, ["Other Identifiers"])
        : findPugSectionFlexible(rootSections, ["Other Identifiers"]);

      const dsstoxSec = otherIdSec && Array.isArray(otherIdSec.Section)
        ? findPugSectionFlexible(otherIdSec.Section, ["DSSTox Substance ID", "DSSTox"])
        : otherIdSec;

      const priorityPool = [];
      if (dsstoxSec) {
        collectDeepStrings(dsstoxSec, priorityPool, 30);
      }
      if (otherIdSec) {
        collectDeepStrings(otherIdSec, priorityPool, 80);
      }

      for (let i = 0; i < priorityPool.length; i++) {
        const match = String(priorityPool[i]).match(/\bDTXSID\d+\b/i);
        if (match) {
          return match[0].toUpperCase();
        }
      }

      const fallbackPool = [];
      collectDeepStrings({ Section: rootSections }, fallbackPool, 250);
      for (let i = 0; i < fallbackPool.length; i++) {
        const match = String(fallbackPool[i]).match(/\bDTXSID\d+\b/i);
        if (match) {
          return match[0].toUpperCase();
        }
      }

      return "";
    }

    const COMMON_P_CODE_MAP = {
      P203: "Obtain, read, and follow all safety instructions before use.",
      P210: "Keep away from heat, hot surface, sparks, open flames and other ignition sources. No smoking.",
      P220: "Keep away from clothing and other combustible materials.",
      P222: "Do not allow contact with air.",
      P223: "Do not allow contact with water.",
      P233: "Keep container tightly closed.",
      P235: "Keep cool.",
      P250: "Do not subject to grinding/shock/friction/etc.",
      P260: "Do not breathe dust, fume, gas, mist, vapors, or spray.",
      P261: "Avoid breathing dust, fume, gas, mist, vapors, or spray.",
      P262: "Do not get in eyes, on skin, or on clothing.",
      P264: "Wash hands and exposed skin thoroughly after handling.",
      P265: "Do not touch eyes.",
      P270: "Do not eat, drink, or smoke when using this product.",
      P271: "Use only outdoors or in a well-ventilated area.",
      P272: "Contaminated work clothing should not be allowed out of the workplace.",
      P273: "Avoid release to the environment.",
      P280: "Wear complete PPE such as nitrile gloves, chemical-resistant lab coat, and safety glasses or goggles.",
      P301: "If swallowed, seek medical help.",
      P316: "Get emergency medical help immediately.",
      P317: "Get medical help.",
      P318: "If exposed or concerned, get medical advice.",
      P319: "Get medical help if you feel unwell.",
      P321: "Specific treatment may be required; follow first-aid guidance.",
      P330: "Rinse mouth.",
      P331: "Do NOT induce vomiting.",
      P333: "If skin irritation or rash occurs, get medical help.",
      P337: "If eye irritation persists, get medical help.",
      P338: "Remove contact lenses, if present and easy to do; continue rinsing.",
      P340: "If inhaled, remove person to fresh air and keep comfortable for breathing.",
      P352: "Wash with plenty of water.",
      P354: "Immediately rinse with water for several minutes.",
      P361: "Take off immediately all contaminated clothing.",
      P362: "Take off contaminated clothing.",
      P363: "Wash contaminated clothing before reuse.",
      P364: "And wash it before reuse.",
      P391: "Collect spillage.",
      P402: "Store in a dry place.",
      P403: "Store in a well-ventilated place.",
      P404: "Store in a closed container.",
      P405: "Store locked up.",
      P410: "Protect from sunlight.",
      P412: "Do not expose to temperatures exceeding 50 °C / 122 °F.",
      P501: "Dispose of contents and container in accordance with local/regional regulations."
    };

    function translatePCodeExpression(expr) {
      const normalized = String(expr || "").replace(/\s+/g, "").toUpperCase();
      if (!normalized) return null;

      if (COMMON_P_CODE_MAP[normalized]) {
        return normalized + ": " + COMMON_P_CODE_MAP[normalized];
      }

      const parts = normalized.split("+").map(function(p) {
        return p.startsWith("P") ? p : "P" + p;
      });
      const translations = [];

      parts.forEach(function(code) {
        const msg = COMMON_P_CODE_MAP[code];
        if (msg && translations.indexOf(msg) === -1) {
          translations.push(msg);
        }
      });

      return translations.length ? normalized + ": " + translations.join(" ") : null;
    }

    function extractPrecautionStatements(rootSections, ghsSec) {
      const rawItems = [];

      if (ghsSec) {
        const pool = Array.isArray(ghsSec.Section) ? ghsSec.Section : [ghsSec];
        const pSec = findPugSectionFlexible(pool, [
          "Precautionary Statement Codes",
          "Precautionary Statements",
          "Precautionary",
          "Prevention",
          "Response",
          "Storage",
          "Disposal"
        ]);
        if (pSec) {
          rawItems.push.apply(rawItems, extractPugStrings(pSec, 12));
        }
      }

      if (!rawItems.length) {
        const candidateSections = [];
        if (ghsSec) candidateSections.push(ghsSec);
        findPugSectionsByKeyword(rootSections, ["safety", "hazard", "ghs", "precaution"]).forEach(function(sec) {
          if (candidateSections.indexOf(sec) === -1) candidateSections.push(sec);
        });

        const deepStrings = [];
        candidateSections.forEach(function(sec) {
          collectDeepStrings(sec, deepStrings, 60);
        });

        deepStrings.forEach(function(str) {
          if (
            /\bP\d{3}[A-Z]?\b/.test(str) ||
            /\b(?:wear protective|avoid breathing|keep away from|wash (?:hands|skin|thoroughly)|store in a (?:well-ventilated|cool)|do not (?:eat, drink|breathe))\b/i.test(str)
          ) {
            if (rawItems.indexOf(str) === -1) rawItems.push(str);
          }
        });
      }

      const readable = [];
      const seenReadable = new Set();
      const unmappedCodes = [];
      const seenCodes = new Set();
      const textItems = [];

      rawItems.forEach(function(item) {
        const cleaned = String(item)
          .replace(/\s*\([^)]*click each P-code[^)]*\)/gi, "")
          .replace(/\s+/g, " ")
          .trim();

        if (!cleaned) return;

        const matches = cleaned.match(/\bP\d{3}[A-Z]?(?:\s*\+\s*P?\d{3}[A-Z]?)*\b/gi);
        if (matches && matches.length) {
          matches.forEach(function(m) {
            const normCode = m.replace(/\s+/g, "").toUpperCase();
            const labeledPhrase = translatePCodeExpression(normCode);
            if (labeledPhrase) {
              if (!seenReadable.has(labeledPhrase)) {
                seenReadable.add(labeledPhrase);
                readable.push(labeledPhrase);
              }
            } else if (!seenCodes.has(normCode)) {
              seenCodes.add(normCode);
              unmappedCodes.push(normCode);
            }
          });
        } else if (textItems.indexOf(cleaned) === -1) {
          textItems.push(cleaned);
        }
      });

      const finalList = dedupeHazardList(readable.concat(textItems), 6);
      if (finalList.length < 6 && unmappedCodes.length) {
        finalList.push("Other P-codes listed: " + unmappedCodes.slice(0, 8).join(", "));
      }

      return finalList.slice(0, 6);
    }

    function buildTailoredPrecautionFallback(hazardsList, appearanceText, odorText) {
      const combinedContext = [
        Array.isArray(hazardsList) ? hazardsList.join(" ") : "",
        appearanceText || "",
        odorText || ""
      ].join(" ");

      const notes = [];

      if (/\b(?:H22\d|H23\d|flammable|extremely flammable|highly flammable)\b/i.test(combinedContext)) {
        notes.push("Keep away from heat, sparks, open flames, and ignition sources.");
      }
      if (/\b(?:H27\d|oxidizing|may cause or intensify fire)\b/i.test(combinedContext)) {
        notes.push("Keep away from combustible and reducing materials.");
      }
      if (/\b(?:H290|H314|H318|corrosive|burns)\b/i.test(combinedContext)) {
        notes.push("Avoid contact with skin and eyes; use chemical-resistant gloves and eye protection.");
      }
      if (/\b(?:H30\d|H31\d|H33\d|toxic|fatal|harmful)\b/i.test(combinedContext)) {
        notes.push("Avoid inhalation, ingestion, and skin contact; handle with appropriate containment.");
      }
      if (/\b(?:H335|H336|vapor|vapour|fume|dust|aerosol|pungent|irritating)\b/i.test(combinedContext)) {
        notes.push("Use in a well-ventilated area or local exhaust/fume hood to limit vapor or dust exposure.");
      }
      if (/\b(?:H40\d|H41\d|aquatic|environment)\b/i.test(combinedContext)) {
        notes.push("Avoid release to the environment and follow proper chemical waste disposal.");
      }

      if (notes.length) {
        return notes.slice(0, 3).join(" ");
      }

      return "No precautions found in the sources.";
    }

    function extractPugStrings(sectionObj, maxItems) {
      const results = [];
      function walk(node) {
        if (!node || results.length >= (maxItems || 4)) return;
        if (node.Information && Array.isArray(node.Information)) {
          node.Information.forEach(function(info) {
            if (results.length >= (maxItems || 4)) return;
            const swm = info.Value && info.Value.StringWithMarkup;
            if (Array.isArray(swm)) {
              swm.forEach(function(item) {
                if (item.String && results.length < (maxItems || 4)) {
                  const clean = item.String.replace(/\s+/g, " ").trim();
                  if (clean && results.indexOf(clean) === -1) results.push(clean);
                }
              });
            } else if (info.Value && Array.isArray(info.Value.Number)) {
              const unit = info.Value.Unit || "";
              const numStr = info.Value.Number.join(", ") + (unit ? " " + unit : "");
              if (results.indexOf(numStr) === -1) results.push(numStr);
            }
          });
        }
        if (node.Section && Array.isArray(node.Section)) {
          node.Section.forEach(walk);
        }
      }
      walk(sectionObj);
      return results;
    }

    function formatBracketSignalWord(str) {
      return String(str || "").replace(
        /(\[(?:Danger|Warning))\s+(?=[A-Za-z])/g,
        "$1: "
      );
    }

    function findPugSection(sections, headingName) {
      if (!Array.isArray(sections)) return null;
      for (let i = 0; i < sections.length; i++) {
        const s = sections[i];
        if (s.TOCHeading && s.TOCHeading.toLowerCase() === headingName.toLowerCase()) return s;
        if (s.Section) {
          const found = findPugSection(s.Section, headingName);
          if (found) return found;
        }
      }
      return null;
    }

    function findPugSectionFlexible(sections, headingNamesOrKeywords) {
      if (!Array.isArray(sections)) return null;
      const targets = Array.isArray(headingNamesOrKeywords)
        ? headingNamesOrKeywords
        : [headingNamesOrKeywords];
      const lowerTargets = targets
        .map(function(t) { return String(t || "").toLowerCase().trim(); })
        .filter(Boolean);

      function walkExact(list) {
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          const heading = (s.TOCHeading || "").toLowerCase().trim();
          if (heading && lowerTargets.indexOf(heading) !== -1) return s;
          if (Array.isArray(s.Section)) {
            const found = walkExact(s.Section);
            if (found) return found;
          }
        }
        return null;
      }

      function walkPartial(list) {
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          const heading = (s.TOCHeading || "").toLowerCase().trim();
          if (
            heading &&
            lowerTargets.some(function(kw) { return heading.indexOf(kw) !== -1; })
          ) {
            return s;
          }
          if (Array.isArray(s.Section)) {
            const found = walkPartial(s.Section);
            if (found) return found;
          }
        }
        return null;
      }

      return walkExact(sections) || walkPartial(sections);
    }

    function cleanAppearanceText(rawText, compoundTitle) {
      if (!rawText) return "Not reported";

      let text = String(rawText)
        .replace(/\s*\([^)]*(?:NTP|USCG|HSDB|NIOSH|EPA|OECD|CAMEO|WHO|FAO|19\d\d|20\d\d)[^)]*\)/gi, "")
        .replace(/\s+/g, " ")
        .trim();

      const sentences = text.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [text];
      const kept = [];

      const clutterPattern =
        /\b(?:mixes with|miscible|immiscible|soluble in|insoluble in|solubility|dissolves in|flash point|boiling point|melting point|sublimes|decomposes|vapor pressure|vapor density|vapors? (?:are|may be)|flash back|confined spaces|sewers|buildings|used (?:to|in|for|as)|application(?:s)?|herbicide|pesticide|fertilizer|solvent|ingredient|reagent|manufactur(?:e|ing)|produc(?:e|tion)|petroleum|iron and steel|reacts? with|reaction(?:s)?|reactivity|corrosive|explosive|flammable|toxic|poison|irritant|hazard(?:ous)?|fire-?fighting|extinguish|foam|dry chemical|water spray|may explode|long[- ]term exposure|short[- ]term exposure|rate of onset|persistence:|odor threshold:|source\/use\/other hazard|will char|char wood|unlikely to cause a fire|sinks in water|floats on water)\b/i;

      for (let i = 0; i < sentences.length; i++) {
        let s = sentences[i].trim();
        if (!s) continue;

        if (i === 0) {
          const escapedTitle = (compoundTitle || "")
            .trim()
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

          if (escapedTitle) {
            s = s.replace(
              new RegExp("^(?:" + escapedTitle + "|[a-z0-9\\-(),\\s]+?)\\s+(?:appears as|is a|is an|is)\\s+", "i"),
              ""
            );
          } else {
            s = s.replace(/^[A-Za-z0-9\-(),\s]+?\s+(?:appears as|is a|is an|is)\s+/i, "");
          }

          s = s
            .replace(/\s+with a\s+(?:faintly\s+|characteristic\s+|sweet(?:ish)?\s+|pungent\s+|mild\s+|strong\s+)?odor\b.*$/i, "")
            .replace(/\s+(?:used\s+(?:to|in|for|as)|soluble|miscible|reacts)\b.*$/i, "")
            .replace(/;\s*(?:completely\s+)?(?:mixes|miscible|soluble|insoluble)\b.*$/i, "")
            .trim();
        }

        if (clutterPattern.test(s)) {
          if (kept.length > 0) break;
          continue;
        }

        kept.push(s);
        if (kept.length >= 1 || kept.join(" ").length >= 160) break;
      }

      let result = (kept.join(" ") || sentences[0] || text).trim();
      result = result.replace(/^[a-z]/, function(ch) { return ch.toUpperCase(); });
      return result.length > 220 ? result.slice(0, 217).replace(/\s+\S*$/, "") + "…" : result;
    }

    function splitAndCleanValues(rawList, options) {
      if (!Array.isArray(rawList) || !rawList.length) return [];
      const opts = typeof options === "boolean" ? { stripDensityNotes: options } : (options || {});
      const stripDensityNotes = Boolean(opts.stripDensityNotes);
      const preferMetric = Boolean(opts.preferMetric);

      const out = [];
      rawList.forEach(function(item) {
        String(item)
          .split(/\s*(?:\s+;\s+|\s*\|\s*)\s*/)
          .forEach(function(part) {
            let clean = part
              .replace(/\s*\([^)]*(?:NTP|USCG|HSDB|NIOSH|EPA|OECD|CAMEO|WHO|FAO|19\d\d|20\d\d)[^)]*\)/gi, "")
              .replace(/\s+/g, " ")
              .trim();

            if (stripDensityNotes) {
              clean = clean
                .replace(/\s*(?:at\s+-?\d+(?:\.\d+)?\s*°F\s*)?[-–—]\s*(?:Less dense than water|More dense than water|Denser than water|will float|sinks in water|heavier than air|lighter than air)[^;.]*/gi, "")
                .replace(/\s*[-–—]\s*(?:Denser than water|Less dense than water|More dense than water|will float|sinks in water)[^;.]*/gi, "")
                .replace(/\s*;\s*(?:will float|sinks in water|less dense than water|more dense than water|denser than water)[^;.]*/gi, "")
                .trim();
            }

            if (preferMetric && /\b(?:°F|lb\/ft³|lb\/gal)\b/i.test(clean) && !/\b(?:g\/cm³|g\/mL|g\/cu\s*cm|kg\/L|kg\/m³|°C)\b/i.test(clean)) {
              return;
            }

            if (clean && out.indexOf(clean) === -1) out.push(clean);
          });
      });
      return out;
    }

    function formatPrimaryAndSecondary(rawList, preferredPattern, maxSecondary, isDensityField) {
      const vals = splitAndCleanValues(rawList, {
        stripDensityNotes: Boolean(isDensityField),
        preferMetric: Boolean(isDensityField)
      });
      if (!vals.length) return '<div class="res-metric-val" style="font-size:0.92rem;">Not reported</div>';

      let primaryIdx = 0;
      if (preferredPattern) {
        const foundIdx = vals.findIndex(function(v) { return preferredPattern.test(v); });
        if (foundIdx !== -1) primaryIdx = foundIdx;
      }

      const primary = vals[primaryIdx];
      const secondary = vals
        .filter(function(_, idx) { return idx !== primaryIdx; })
        .slice(0, maxSecondary || 2);

      const primaryHtml =
        '<div class="res-metric-val" style="font-size:0.94rem;line-height:1.25;overflow-wrap:anywhere;">' +
        escapeHtml(primary) +
        "</div>";
      if (!secondary.length) return primaryHtml;

      const secondaryHtml =
        '<div style="font-size:0.74rem;font-weight:500;color:var(--text-secondary);line-height:1.35;margin-top:4px;overflow-wrap:anywhere;">' +
          escapeHtml(secondary.join(" • ")) +
        "</div>";

      return primaryHtml + secondaryHtml;
    }

    function dedupeHazardList(rawHazards, limit) {
      const maxItems = limit || 6;
      const seenCodes = new Set();
      const seenNorm = new Set();
      const out = [];

      (rawHazards || []).forEach(function(h) {
        String(h)
          .split(/\s*(?:\||•)\s*/)
          .map(function(s) { return s.replace(/\s+/g, " ").trim(); })
          .filter(Boolean)
          .forEach(function(part) {
            if (out.length >= maxItems) return;

            const codeMatch = part.match(/\b(H\d{3}[A-Z]?)\b/i);
            const codeKey = codeMatch ? codeMatch[1].toUpperCase() : null;

            const strippedQualifiers = part
              .replace(/\b(H\d{3}[A-Z]?)\s*\([^)]*\)/gi, "$1")
              .replace(/\s*\([^)]*%[^)]*\)/g, "")
              .replace(/\s*\[[^\]]*\]/g, "")
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, " ")
              .trim();

            if ((codeKey && seenCodes.has(codeKey)) || seenNorm.has(strippedQualifiers)) {
              return;
            }

            if (codeKey) seenCodes.add(codeKey);
            seenNorm.add(strippedQualifiers);
            out.push(part.replace(/\s*\([^)]*%[^)]*\)/g, ""));
          });
      });

      return out;
    }

    function findPugSectionsByKeyword(sections, keywords, matches) {
      const found = matches || [];
      if (!Array.isArray(sections)) return found;
      const lowerKeywords = keywords.map(function(k) { return String(k).toLowerCase(); });

      for (let i = 0; i < sections.length; i++) {
        const s = sections[i];
        const heading = (s.TOCHeading || "").toLowerCase();
        const matchesAny = lowerKeywords.some(function(kw) { return heading.indexOf(kw) !== -1; });
        if (matchesAny && found.indexOf(s) === -1) {
          found.push(s);
        }
        if (Array.isArray(s.Section)) {
          findPugSectionsByKeyword(s.Section, keywords, found);
        }
      }
      return found;
    }

    function collectDeepStrings(node, outList, maxItems) {
      const limit = maxItems || 40;
      if (!node || outList.length >= limit) return;

      if (typeof node === "string") {
        const clean = node.replace(/\s+/g, " ").trim();
        if (clean && outList.indexOf(clean) === -1) outList.push(clean);
        return;
      }

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length && outList.length < limit; i++) {
          collectDeepStrings(node[i], outList, limit);
        }
        return;
      }

      if (typeof node === "object") {
        if (typeof node.String === "string") {
          collectDeepStrings(node.String, outList, limit);
        }
        const keys = Object.keys(node);
        for (let i = 0; i < keys.length && outList.length < limit; i++) {
          const k = keys[i];
          if (k === "TOCHeading" || k === "Description" || k === "URL" || k === "Reference") continue;
          collectDeepStrings(node[k], outList, limit);
        }
      }
    }

    function extractHazardStatements(rootSections, ghsSec) {
      const candidateSections = [];
      if (ghsSec) candidateSections.push(ghsSec);

      const safetySections = findPugSectionsByKeyword(rootSections, ["safety", "hazard", "ghs"]);
      safetySections.forEach(function(sec) {
        if (candidateSections.indexOf(sec) === -1) candidateSections.push(sec);
      });

      const rawStrings = [];
      candidateSections.forEach(function(sec) {
        collectDeepStrings(sec, rawStrings, 60);
      });

      const hStatements = [];
      const descriptiveHazards = [];

      rawStrings.forEach(function(str) {
        if (/\bH\d{3}[A-Z]?\b/.test(str)) {
          if (hStatements.indexOf(str) === -1) hStatements.push(str);
        } else if (
          /\b(flammable|explosive|toxic|harmful|corrosive|irritant|carcinogenic|mutagenic|sensitizer|asphyxiant|oxidizing)\b/i.test(str) &&
          str.length <= 180 &&
          descriptiveHazards.indexOf(str) === -1
        ) {
          descriptiveHazards.push(str);
        }
      });

      const combined = hStatements.length ? hStatements : descriptiveHazards;
      return combined.slice(0, 6).map(formatBracketSignalWord);
    }

    function formatMagentaSection(label, itemsOrText, fallbackText, isEcotox, totalCount) {
      const labelHtml =
        '<strong style="font-weight:700;color:var(--cmp-heading, #8A1538);">' +
        escapeHtml(label) +
        ":</strong>";

      if (typeof itemsOrText === "string") {
        return (
          '<div class="res-note" style="color:var(--text-primary);">' +
            labelHtml + " " + escapeHtml(itemsOrText || fallbackText) +
          "</div>"
        );
      }

      if (!Array.isArray(itemsOrText) || !itemsOrText.length) {
        return (
          '<div class="res-note" style="color:var(--text-primary);">' +
            labelHtml + " " + escapeHtml(fallbackText) +
          "</div>"
        );
      }

      const lis = itemsOrText.map(function(entry) {
        const clean = isEcotox
          ? String(entry)
              .replace(/\/([A-Z][a-z]+\s+[a-z]+)\//g, "$1")
              .replace(/\/(static|semi-static|flow-through)\//gi, "$1")
              .replace(/\s+/g, " ")
              .trim()
          : String(entry).replace(/\s+/g, " ").trim();
        return '<li style="margin-bottom:4px;color:var(--text-primary);">' + escapeHtml(clean) + "</li>";
      });

      const noteFooter =
        isEcotox && typeof totalCount === "number" && totalCount > itemsOrText.length
          ? '<div style="font-size:0.74rem;color:var(--text-secondary);margin-top:4px;">Showing top ' +
              itemsOrText.length +
              " of " +
              totalCount +
              " records — open PubChem for full ecotoxicity data.</div>"
          : "";
const isCollapsible = label === "GHS Hazards" || label === "Precautions" || label === "Ecotoxicity";
      if (isCollapsible) {
        const openAttr = (label === "GHS Hazards" && itemsOrText.length <= 3) ? " open" : "";
        return (
          '<details class="res-note" style="color:var(--text-primary);"' + openAttr + ">" +
            '<summary style="cursor:pointer;user-select:none;font-weight:700;color:var(--cmp-heading, #8A1538);">' +
              escapeHtml(label) + " (" + itemsOrText.length + ")" +
            "</summary>" +
            '<ul style="margin:6px 0 0 18px;padding:0;color:var(--text-primary);">' +
              lis.join("") +
            "</ul>" +
            noteFooter +
          "</details>"
        );
      }

      return (
        '<div class="res-note" style="color:var(--text-primary);">' +
          labelHtml +
          '<ul style="margin:4px 0 0 18px;padding:0;color:var(--text-primary);">' +
            lis.join("") +
          "</ul>" +
          noteFooter +
        "</div>"
      );
    }

    function renderCompoundDisclaimerBanner(containerEl) {
      if (!containerEl) return;

      const safeText = (typeof escapeHtml === "function")
        ? escapeHtml
        : function(s) {
            return String(s ?? "").replace(/[&<>"']/g, function(m) {
              return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m];
            });
          };

      const msg =
        "Results may be inaccurate, incomplete, or misleading. " +
        "You are responsible for verifying all data against primary sources before using it.";

      containerEl.innerHTML =
        '<div role="note" style="' +
          "margin:4px 0 10px;" +
          "padding:7px 10px;" +
          "border-radius:6px;" +
          "border-left:3px solid var(--cmp-heading, #8A1538);" +
          "background:var(--bg-secondary, rgba(138, 21, 56, 0.05));" +
          "color:var(--text-secondary);" +
          "font-size:0.74rem;" +
          "line-height:1.4;" +
        '">' +
          '<strong style="color:var(--cmp-heading, #8A1538);">Disclaimer:</strong> ' +
          safeText(msg) +
        "</div>";
    }

    async function runCompoundLookup(logIt) {
      const qInput = document.getElementById("cmpQueryInput");
      const out = document.getElementById("compoundResultBox");
      const expBtn = document.getElementById("exportCompoundCardBtn");
      if (!qInput || !out) return;

      const rawQ = qInput.value.trim();
      if (!rawQ) {
        out.classList.add("error");
        out.textContent = "Enter a compound name, CAS number, formula, or SMILES.";
        return;
      }

      out.classList.remove("error");
      out.innerHTML = '<div style="font-size:0.82rem;color:var(--text-primary);">Searching for <strong>' + escapeHtml(rawQ) + "</strong>…</div>";
      if (expBtn) expBtn.disabled = true;
      const searchBtn = document.getElementById("searchCompoundBtn");
      if (searchBtn) { searchBtn.disabled = true; searchBtn.textContent = "Searching…"; }

      try {
        const propFields = "Title,IUPACName,MolecularFormula,MolecularWeight,InChIKey,ExactMass,XLogP,TPSA,HBondDonorCount,HBondAcceptorCount,RotatableBondCount,IsomericSMILES,CanonicalSMILES,ConnectivitySMILES";
        const propUrl = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/" + encodeURIComponent(rawQ) + "/property/" + propFields + "/JSON";
        let propResp = await fetch(propUrl);
        if (!propResp.ok) {
          const smilesUrl = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/smiles/" + encodeURIComponent(rawQ) + "/property/" + propFields + "/JSON";
          propResp = await fetch(smilesUrl);
        }
        if (!propResp.ok) throw new Error("Compound not found in database.");

        const propJson = await propResp.json();
        const props = propJson.PropertyTable.Properties[0];
        const cid = props.CID;
        const title = props.Title || rawQ;
        const iupac = props.IUPACName || "Not indexed";
        const smiles =
          props.IsomericSMILES ||
          props.CanonicalSMILES ||
          props.ConnectivitySMILES ||
          props.SMILES ||
          "";
        const rawFormula = props.MolecularFormula || "—";
        const formula = formatChemFormula(rawFormula);
        const mw = props.MolecularWeight ? Number(props.MolecularWeight).toFixed(3) + " g/mol" : "—";
        let casNum = "", pkaHtml = "", flashPtHtml = "", solubText = "";

        let appearance = "Not reported";
        let odor = "Not reported";
        let mpHtml = "Not reported";
        let bpHtml = "Not reported";
        let densityHtml = "Not reported";
        let mpSummary = "Not reported";
        let bpSummary = "Not reported";
        let ghsHazards = [];
        let ghsPrecautions = [];
        let ecotoxAll = [];

        const nistUrl = "https://webbook.nist.gov/cgi/cbook.cgi?Name=" + encodeURIComponent(title) + "&Units=SI";
        const pubchemPageUrl = "https://pubchem.ncbi.nlm.nih.gov/compound/" + cid;
        let comptoxUrl = "https://comptox.epa.gov/dashboard/";

        const viewResp = await fetch("https://pubchem.ncbi.nlm.nih.gov/rest/pug_view/data/compound/" + cid + "/JSON");
        if (viewResp.ok) {
          const viewJson = await viewResp.json();
          const rootSections = (viewJson.Record && viewJson.Record.Section) || [];

          const dtxsid = extractDtxsid(rootSections);
          if (dtxsid) {
            comptoxUrl = "https://comptox.epa.gov/dashboard/chemical/details/" + encodeURIComponent(dtxsid);
          }

          const physSec = findPugSectionFlexible(rootSections, [
            "Experimental Properties",
            "Chemical and Physical Properties",
            "Physical and Chemical Properties"
          ]);

          if (physSec) {
            const physPool = physSec.Section || [physSec];
            const descSec = findPugSectionFlexible(physPool, [
              "Physical Description",
              "Color/Form",
              "Color / Form",
              "Physical State",
              "Appearance"
            ]);
            const odorSec = findPugSectionFlexible(physPool, ["Odor"]);
            const mpSec = findPugSectionFlexible(physPool, [
              "Melting Point",
              "Melting point"
            ]);
            const bpSec = findPugSectionFlexible(physPool, [
              "Boiling Point",
              "Boiling point"
            ]);
            const densSec = findPugSectionFlexible(physPool, [
              "Density",
              "Specific Gravity",
              "Relative Density"
            ]);
            const casSec = findPugSectionFlexible(rootSections, ["CAS"]);
            const casArr = extractPugStrings(casSec, 1);
            if (casArr.length) {
              const cm = casArr[0].match(/\b\d{2,7}-\d{2}-\d\b/);
              if (cm) casNum = cm[0];
            }
            const pkaArr = extractPugStrings(findPugSectionFlexible(physPool, ["Dissociation Constants", "pKa"]), 2);
            const solArr = extractPugStrings(findPugSectionFlexible(physPool, ["Solubility"]), 2);
            if (pkaArr.length) pkaHtml = '<div class="res-metric"><div class="res-metric-label">pKₐ</div>' + formatPrimaryAndSecondary(pkaArr, /pKa/i, 1, false) + "</div>";
            if (solArr.length) solubText = splitAndCleanValues(solArr, false).slice(0, 2).join(" • ");
  
            const descArr = extractPugStrings(descSec, 2);
            const odorArr = extractPugStrings(odorSec, 1);
            const mpArr = extractPugStrings(mpSec, 5);
            const bpArr = extractPugStrings(bpSec, 5);
            const densArr = extractPugStrings(densSec, 5);

            if (descArr.length) {
              appearance = cleanAppearanceText(descArr[0], title);
            }
            if (odorArr.length) {
              odor = odorArr[0].replace(/\s*\([^)]*\)/g, "").trim();
            }

            mpHtml = formatPrimaryAndSecondary(mpArr, /°C/i, 2, false);
            bpHtml = formatPrimaryAndSecondary(bpArr, /°C/i, 2, false);
            densityHtml = formatPrimaryAndSecondary(densArr, /g\/(?:cm³|mL|cu\s*cm|kg\/L)/i, 2, true);

            const cleanMpList = splitAndCleanValues(mpArr, false);
            const cleanBpList = splitAndCleanValues(bpArr, false);
            mpSummary = cleanMpList.find(function(v) { return /°C/i.test(v); }) || cleanMpList[0] || "Not reported";
            bpSummary = cleanBpList.find(function(v) { return /°C/i.test(v); }) || cleanBpList[0] || "Not reported";
          }

          const safetySec = findPugSection(rootSections, "Safety and Hazards");
          const ghsSec = safetySec && safetySec.Section ? findPugSection(safetySec.Section, "GHS Classification") : null;
          ghsHazards = extractHazardStatements(rootSections, ghsSec);

          if (ghsSec) {
            ghsPrecautions = extractPrecautionStatements(rootSections, ghsSec);
          }

          const toxSec = findPugSection(rootSections, "Toxicity");
          if (toxSec && toxSec.Section) {
            const ecoSec =
              findPugSection(toxSec.Section, "Ecotoxicity Values") ||
              findPugSection(toxSec.Section, "Environmental Fate/Exposure");
            ecotoxAll = extractPugStrings(ecoSec, 8);
          }
        }

        lastCompoundRecord = {
          cid: cid,
          title: title,
          iupac: iupac,
          smiles: smiles,
          formula: rawFormula,
          mw: mw,
          appearance: appearance,
          odor: odor,
          mp: mpSummary,
          bp: bpSummary,
          density: densityHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
          ghsHazards: ghsHazards,
          ghsPrecautions: ghsPrecautions,
          ecotox: ecotoxAll
        };
        sharedCmpData = lastCompoundRecord;
        if (expBtn) expBtn.disabled = false;

        const hazardsSplit = dedupeHazardList(ghsHazards, 6);
        const precautionsSplit = dedupeHazardList(ghsPrecautions, 6);
        const tailoredPrecautionFallback = buildTailoredPrecautionFallback(
          hazardsSplit,
          appearance,
          odor
        );

        if (lastCompoundRecord) {
          lastCompoundRecord.precautionsFallback = tailoredPrecautionFallback;
        }

        out.classList.remove("error");
        out.innerHTML =
          '<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin-bottom:14px;">' +
            '<div id="cmpStructureBox" style="position:relative;background:var(--bg-primary);border:1px solid var(--border-color);border-radius:10px;padding:8px 8px 34px;flex:0 0 auto;width:min(240px,100%);aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;overflow:hidden;">' +
              '<div id="cmpStructureContent" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden;">' +
                '<svg id="cmpStructureSvg" viewBox="0 0 220 220" style="width:100%;height:100%;display:block;" role="img" aria-label="2D skeletal structure of ' + escapeHtml(title) + '"></svg>' +
              "</div>" +
              '<div id="cmpRendererPill" role="group" aria-label="Structure renderer" style="display:none;position:absolute;bottom:8px;left:50%;transform:translateX(-50%);align-items:center;padding:2px;border-radius:999px;background:var(--bg-secondary, #f1f5f9);border:1px solid var(--border-color);box-shadow:0 2px 6px rgba(0,0,0,0.08);z-index:2;">' + 
                '<button type="button" id="cmpModeSmilesBtn" style="border:none;border-radius:999px;padding:3px 10px;font-size:0.68rem;font-weight:700;cursor:pointer;line-height:1.2;transition:all 0.15s ease;">SMILES</button>' +
                '<button type="button" id="cmpModePubchemBtn" style="border:none;border-radius:999px;padding:3px 10px;font-size:0.68rem;font-weight:700;cursor:pointer;line-height:1.2;transition:all 0.15s ease;">PubChem</button>' +
              "</div>" +
            "</div>" +
            '<div style="flex:1;min-width:210px;">' +
              '<div class="res-metric-label">CID ' + cid + (casNum ? " • CAS " + escapeHtml(casNum) : "") + "</div>" +
              '<div style="font-size:1.12rem;font-weight:800;margin:2px 0;color:var(--text-primary);">' + escapeHtml(title) + " (" + formula + ")</div>" +
              '<div style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:8px;"><strong style="color:var(--text-primary);">IUPAC:</strong> ' + escapeHtml(iupac) + "</div>" +
              '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:0.74rem;">' +
                (smiles ? '<button type="button" class="btn-small" id="loadCmpToBuilderBtn">Open in Structure Builder</button>' : "") +
                '<a href="' + pubchemPageUrl + '" target="_blank" rel="noopener noreferrer" class="news-link">PubChem ' + UI_ICONS.arrowUpRight + "</a>" +
                '<a href="' + nistUrl + '" target="_blank" rel="noopener noreferrer" class="news-link">NIST WebBook ' + UI_ICONS.arrowUpRight + "</a>" +
                '<a href="' + comptoxUrl + '" target="_blank" rel="noopener noreferrer" class="news-link">CompTox ' + UI_ICONS.arrowUpRight + "</a>" +
              "</div>" +
            "</div>" +
          "</div>" +
          '<div class="res-grid">' +
            '<div class="res-metric"><div class="res-metric-label">Molecular Weight</div><div class="res-metric-val">' + escapeHtml(mw) + "</div></div>" +
            '<div class="res-metric"><div class="res-metric-label">Melting Point</div>' + mpHtml + "</div>" +
            '<div class="res-metric"><div class="res-metric-label">Boiling Point</div>' + bpHtml + "</div>" +
            '<div class="res-metric"><div class="res-metric-label">Density</div>' + densityHtml + "</div>" +
            pkaHtml +
          "</div>" +
          (solubText ? formatMagentaSection("Solubility", solubText, "Not reported", false) : "") +
          formatMagentaSection("Appearance / State", appearance, "Not reported", false) +
          formatMagentaSection("Odor", odor, "Not reported", false) +
          formatMagentaSection("GHS Hazards", hazardsSplit.slice(0, 6), "None listed in PUG View.", false) +
          formatMagentaSection(
            "Precautions",
            precautionsSplit.length ? precautionsSplit.slice(0, 6) : tailoredPrecautionFallback,
            "No precautions found in the sources.",
            false
          ) +
          formatMagentaSection("Ecotoxicity", ecotoxAll.slice(0, 3), "No primary ecotoxicity values listed.", true, ecotoxAll.length);

        lastCmpStructureSmiles = smiles;
        lastCmpStructureTitle = title;
        lastCmpStructureCid = cid;
        const isComplexSaltOrMetal = !smiles || smiles.indexOf(".") !== -1 || /\[(Cr|Fe|Cu|Pt|Pd|Zn|Mg|Na|K|Ca|Al|Hg|Pb|As)/i.test(smiles);
        cmpStructureMode = isComplexSaltOrMetal ? "pubchem" : "smiles";        
        drawCurrentCompoundStructure();

        const smiBtn = document.getElementById("cmpModeSmilesBtn");
        const pcBtn = document.getElementById("cmpModePubchemBtn");
        if (smiBtn) {
          smiBtn.addEventListener("click", function() {
            cmpStructureMode = "smiles";
            drawCurrentCompoundStructure();
          });
        }
        if (pcBtn) {
          pcBtn.addEventListener("click", function() {
            cmpStructureMode = "pubchem";
            drawCurrentCompoundStructure();
          });
        }

        const loadBtn = document.getElementById("loadCmpToBuilderBtn");
        if (loadBtn && smiles) {
          loadBtn.addEventListener("click", function() {
            const smiInput = document.getElementById("smilesImportInput");
            if (smiInput) smiInput.value = smiles;
            switchView("organic");
            importSmilesOrFormula(smiles);
          });
        }

        if (logIt) {
          logCalculation("Compound Finder", title + " (CID " + cid + ", " + rawFormula + ") | MW: " + mw + " | MP: " + mpSummary + " | BP: " + bpSummary);
        }
} catch (err) {
        out.classList.add("error");
        out.textContent = err.message || "Unable to retrieve compound data.";
        // Asynchronous "Did you mean:" suggestions from local reagent dictionary + PubChem
        (async function() {
          const localDym = getFuzzyWordMatches(rawQ, COMMON_REAGENTS, 4).map(function(m) { return m.text; });
          const pcDym = await fetchPubchemAutocomplete(rawQ);
          const merged = Array.from(new Set(pcDym.concat(localDym))).filter(function(s) {
            return s.toLowerCase() !== rawQ.toLowerCase();
          }).slice(0, 4);
          if (!merged.length || !out.classList.contains("error")) return;
          const bar = document.createElement("div");
          bar.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px;font-weight:500;";
          bar.innerHTML = "<span>Did you mean:</span>" + merged.map(function(s) {
            return '<button type="button" class="search-dym-chip" data-cmp-dym="' + escapeHtml(s) + '">' + escapeHtml(s) + "</button>";
          }).join("");
          out.appendChild(bar);
          bar.querySelectorAll("[data-cmp-dym]").forEach(function(btn) {
            btn.addEventListener("click", function() {
              qInput.value = btn.dataset.cmpDym;
              runCompoundLookup(true);
            });
          });
        })();
      }
      finally {
        if (searchBtn) { searchBtn.disabled = false; searchBtn.textContent = "Search"; }
      }
    }

    window._openCompoundSearch = function(queryStr) {
      const qEl = document.getElementById("cmpQueryInput");
      if (qEl) qEl.value = queryStr;
      switchView("labassist");
      activateLabSubtab("compound");
      runCompoundLookup(true);
    };

    setupFinderAutocomplete("cmpQueryInput", {
      minLen: 2,
      fetchSuggestions: async function(q, signal) {
        const pc = await fetchPubchemAutocomplete(q, signal);
        const fuzzy = pc.length ? [] : getFuzzyWordMatches(q, COMMON_REAGENTS, 3).map(function(m) { return m.text; });
        const groups = [];
        if (pc.length) {
          groups.push({
            label: "PubChem Compounds",
            items: pc.map(function(name) {
              return {
                title: name,
                tag: "PubChem",
                onPick: function() {
                  document.getElementById("cmpQueryInput").value = name;
                  runCompoundLookup(true);
                }
              };
            })
          });
        }
        return { groups: groups, dym: fuzzy };
      },
      onPickDym: function(val) {
        document.getElementById("cmpQueryInput").value = val;
        runCompoundLookup(true);
      }
    });

    onEl("searchCompoundBtn", "click", function() { runCompoundLookup(true); });
    const cmpInput = document.getElementById("cmpQueryInput");
    if (cmpInput) {
      cmpInput.addEventListener("keydown", function(e) {
        if (e.key === "Enter") {
          e.preventDefault();
          runCompoundLookup(true);
        }
      });
    }
    document.querySelectorAll(".cmp-preset").forEach(function(btn) {
      btn.addEventListener("click", function() {
        if (cmpInput) cmpInput.value = btn.dataset.cmp;
        runCompoundLookup(true);
      });
    });

    onEl("exportCompoundCardBtn", "click", function() {
      if (!lastCompoundRecord) return;
      const r = lastCompoundRecord;
      const txt = [
        "COMPOUND DATA SHEET",
        "Generated: " + new Date().toLocaleString(),
        "------------------------------------------------------------",
        "Compound: " + r.title + " (CID: " + r.cid + ")",
        "IUPAC Name: " + r.iupac,
        "Formula: " + r.formula,
        "Molecular Weight: " + r.mw,
        "Appearance / State: " + r.appearance,
        "Odor: " + r.odor,
        "Melting Point: " + r.mp,
        "Boiling Point: " + r.bp,
        "Density: " + r.density,
        "",
        "HAZARDS:",
        r.ghsHazards.length ? r.ghsHazards.join("\n") : "None listed",
        "",
        "PRECAUTIONS:",
        r.ghsPrecautions.length ? r.ghsPrecautions.join("\n") : (r.precautionsFallback || "No precautions found in the sources."),
        "",
        "ECOTOXICITY:",
        r.ecotox.length ? r.ecotox.join("\n") : "None listed"
      ].join("\n");

      const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "photon-compound-" + r.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".txt";
      a.click();
      URL.revokeObjectURL(url);
    });

    renderCompoundDisclaimerBanner(document.getElementById("compoundDisclaimerBanner"));
}
