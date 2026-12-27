"use strict";

function setupLabRrl() {
/* =====================================================================
       4B. RRL FINDER (OPENALEX + CROSSREF, BOOLEAN, FILTERS, PAGING, LOG)
    ===================================================================== */
    const RRL_STORAGE_KEY = "labassist_rrl_saved_v1";
    const rrlState = {
      results: [],
      rawResults: [],
      lastOpts: null,
      saved: [],
      style: "apa7",
      page: 1,
      perPage: 10
    };

    try {
      const parsedSaved = JSON.parse(localStorage.getItem(RRL_STORAGE_KEY) || "[]");
      if (Array.isArray(parsedSaved)) rrlState.saved = parsedSaved;
    } catch (e) {
      rrlState.saved = [];
    }

    function rrlEscape(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function normalizeRrlDoi(raw) {
      if (!raw) return "";
      return String(raw)
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\/(dx\.)?doi\.org\//, "")
        .trim();
    }

    function detectDoiQuery(raw) {
      const cleaned = normalizeRrlDoi(raw);
      return /^10\.\d{4,9}\/\S+$/i.test(cleaned) ? cleaned : "";
    }

    function buildBooleanExpression() {
      const andRaw = (document.getElementById("rrlBoolAnd")?.value || "").trim();
      const orRaw = (document.getElementById("rrlBoolOr")?.value || "").trim();
      const phraseRaw = (document.getElementById("rrlBoolPhrase")?.value || "").trim().replace(/^"+|"+$/g, "");
      const notRaw = (document.getElementById("rrlBoolNot")?.value || "").trim();

      const parts = [];
      if (andRaw) {
        const andTerms = andRaw.split(/\s+/).filter(Boolean);
        if (andTerms.length) parts.push(andTerms.join(" AND "));
      }
      if (orRaw) {
        const orTerms = orRaw.split(/[\s,]+/).filter(Boolean);
        if (orTerms.length > 1) parts.push("(" + orTerms.join(" OR ") + ")");
        else if (orTerms.length === 1) parts.push(orTerms[0]);
      }
      if (phraseRaw) {
        parts.push('"' + phraseRaw + '"');
      }
      let expr = parts.join(" AND ");
      if (notRaw) {
        const notTerms = notRaw.split(/[\s,]+/).filter(Boolean);
        if (notTerms.length) {
          expr = (expr ? expr + " " : "") + "NOT (" + notTerms.join(" OR ") + ")";
        }
      }
      return expr.trim();
    }

    // OpenAlex supports AND / OR / NOT natively; convert any "-term" shorthand to "NOT term"
    function compileQueryForOpenAlex(rawQuery) {
      return String(rawQuery || "")
        .replace(/(?:^|\s)-([^\s()"]+)/g, " NOT $1")
        .replace(/\s+/g, " ")
        .trim();
    }

    // Crossref treats AND/OR/NOT as plain words; extract clean positive keywords only
    function compileQueryForCrossref(rawQuery) {
      let q = String(rawQuery || "").trim();
      q = q.replace(/\bNOT\s*\([^)]*\)/gi, " ");
      q = q.replace(/\bNOT\s+(?:"[^"]+"|[^\s)]+)/gi, " ");
      q = q.replace(/(?:^|\s)-(?:"[^"]+"|[^\s)]+)/g, " ");
      q = q.replace(/\b(AND|OR)\b/g, " ");
      q = q.replace(/[()"]/g, " ");
      return q.replace(/\s+/g, " ").trim();
    }

    function hasExplicitBooleanSyntax(rawQuery) {
      return /\b(AND|OR|NOT)\b|"[^"]+"|[()]|(?:^|\s)-[^\s]+/.test(String(rawQuery || ""));
    }

    // Recursive-descent Boolean evaluator for Crossref results & NOT exclusions
    function evaluateBooleanOnText(haystackLower, rawQuery) {
      const tokens = [];
      const re = /"([^"]+)"|\(|\)|\bAND\b|\bOR\b|\bNOT\b|-[^\s()"]+|[^\s()"]+/gi;
      let m;
      while ((m = re.exec(rawQuery)) !== null) {
        if (m[1] !== undefined) {
          tokens.push({ type: "TERM", val: m[1].toLowerCase() });
        } else {
          const tok = m[0];
          const upper = tok.toUpperCase();
          if (tok === "(" || tok === ")") tokens.push({ type: tok });
          else if (upper === "AND" || upper === "OR" || upper === "NOT") tokens.push({ type: upper });
          else if (tok[0] === "-" && tok.length > 1) {
            tokens.push({ type: "NOT" });
            tokens.push({ type: "TERM", val: tok.slice(1).toLowerCase() });
          } else {
            tokens.push({ type: "TERM", val: tok.toLowerCase() });
          }
        }
      }
      if (!tokens.length) return true;

      let pos = 0;
      function peek() { return tokens[pos]; }
      function consume() { return tokens[pos++]; }

      function parseOr() {
        let left = parseAnd();
        while (peek() && peek().type === "OR") {
          consume();
          const right = parseAnd();
          left = left || right;
        }
        return left;
      }

      function parseAnd() {
        let left = parseNot();
        while (peek() && peek().type !== ")" && peek().type !== "OR") {
          if (peek().type === "AND") consume();
          if (!peek() || peek().type === ")" || peek().type === "OR") break;
          const right = parseNot();
          left = left && right;
        }
        return left;
      }

      function parseNot() {
        if (peek() && peek().type === "NOT") {
          consume();
          return !parseNot();
        }
        return parsePrimary();
      }

      function parsePrimary() {
        const t = peek();
        if (!t) return true;
        if (t.type === "(") {
          consume();
          const val = parseOr();
          if (peek() && peek().type === ")") consume();
          return val;
        }
        if (t.type === "TERM") {
          consume();
          return haystackLower.indexOf(t.val) !== -1;
        }
        consume();
        return true;
      }

      return parseOr();
    }

    function reconstructOpenAlexAbstract(invIdx) {
      if (!invIdx || typeof invIdx !== "object") return "";
      const words = [];
      Object.keys(invIdx).forEach(function(token) {
        const positions = invIdx[token];
        if (Array.isArray(positions)) {
          positions.forEach(function(pos) {
            words[pos] = token;
          });
        }
      });
      return words.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    }

    function cleanCrossrefAbstract(rawAbs) {
      if (!rawAbs) return "";
      return String(rawAbs)
        .replace(/<jats:title>.*?<\/jats:title>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    function parseAuthorName(fullOrObj) {
      if (fullOrObj && typeof fullOrObj === "object" && (fullOrObj.family || fullOrObj.given)) {
        const family = (fullOrObj.family || "").trim();
        const given = (fullOrObj.given || "").trim();
        const initials = given
          .split(/[\s.-]+/)
          .filter(function(p) { return p && /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(p[0]); })
          .map(function(part) { return part[0].toUpperCase() + "."; })
          .join(" ");
        return { family: family, given: given, initials: initials };
      }
      const raw = String(fullOrObj || "").trim();
      if (!raw) return { family: "", given: "", initials: "" };
      if (raw.indexOf(",") !== -1) {
        const parts = raw.split(",");
        const family = parts[0].trim();
        const given = (parts[1] || "").trim();
        const initials = given
          .split(/[\s.-]+/)
          .filter(function(p) { return p && /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(p[0]); })
          .map(function(part) { return part[0].toUpperCase() + "."; })
          .join(" ");
        return { family: family, given: given, initials: initials };
      }
      const tokens = raw.split(/\s+/).filter(Boolean);
      const family = tokens.pop() || "";
      const given = tokens.join(" ");
      const initials = tokens
        .filter(function(p) { return /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(p[0]); })
        .map(function(part) { return part[0].toUpperCase() + "."; })
        .join(" ");
      return { family: family, given: given, initials: initials };
    }

    function formatRrlCitation(item, style) {
      const authors = (item.authors || []).map(parseAuthorName).filter(function(a) { return a.family; });
      const year = item.year || "n.d.";
      const title = (item.title || "Untitled").replace(/\.+$/, "");
      const journal = item.journal || "Unknown Source";
      const vol = item.volume || "";
      const issue = item.issue || "";
      const pages = item.pages || "";
      const doi = normalizeRrlDoi(item.doi);
      const doiUrl = doi ? "https://doi.org/" + doi : "";

      if (style === "acs4") {
        const acsAuthors = authors.length
          ? authors.map(function(a) { return a.family + (a.initials ? ", " + a.initials : ""); }).join("; ")
          : "Anon.";
        let tail = " <strong>" + rrlEscape(year) + "</strong>";
        if (vol) tail += ", <em>" + rrlEscape(vol) + "</em>" + (issue ? " (" + rrlEscape(issue) + ")" : "");
        if (pages) tail += ", " + rrlEscape(pages);
        const doiPart = doi ? " DOI: " + rrlEscape(doi) : "";
        return rrlEscape(acsAuthors) + ". " + rrlEscape(title) + ". <em>" + rrlEscape(journal) + "</em>" + tail + "." + doiPart;
      }

      if (style === "cse9") {
        const cseAuthors = authors.length
          ? authors.map(function(a) {
              const noDots = a.initials.replace(/\./g, "").replace(/\s+/g, "");
              return a.family + (noDots ? " " + noDots : "");
            }).join(", ")
          : "Anon";
        let loc = "";
        if (vol) {
          loc = rrlEscape(vol) + (issue ? "(" + rrlEscape(issue) + ")" : "") + (pages ? ":" + rrlEscape(pages) : "");
        } else if (pages) {
          loc = rrlEscape(pages);
        }
        return rrlEscape(cseAuthors) + ". " + rrlEscape(year) + ". " + rrlEscape(title) + ". " + rrlEscape(journal) + (loc ? ". " + loc : "") + ".";
      }

      if (style === "nature") {
        let natAuthors = "Anon.";
        if (authors.length === 1) {
          natAuthors = authors[0].family + (authors[0].initials ? ", " + authors[0].initials : "");
        } else if (authors.length > 1) {
          const shown = authors.slice(0, Math.min(authors.length, 3)).map(function(a) {
            return a.family + (a.initials ? ", " + a.initials : "");
          });
          natAuthors = shown.join(", ") + (authors.length > 3 ? " et al." : "");
        }
        const volPage = [vol ? "<strong>" + rrlEscape(vol) + "</strong>" : "", pages ? rrlEscape(pages) : ""].filter(Boolean).join(", ");
        return rrlEscape(natAuthors) + " " + rrlEscape(title) + ". <em>" + rrlEscape(journal) + "</em>" + (volPage ? " " + volPage : "") + " (" + rrlEscape(year) + ")." + (doiUrl ? " " + rrlEscape(doiUrl) : "");
      }

      let apaAuthors = "Anon.";
      if (authors.length === 1) {
        apaAuthors = authors[0].family + (authors[0].initials ? ", " + authors[0].initials : "");
      } else if (authors.length > 1 && authors.length <= 20) {
        const head = authors.slice(0, -1).map(function(a) {
          return a.family + (a.initials ? ", " + a.initials : "");
        });
        const last = authors[authors.length - 1];
        apaAuthors = head.join(", ") + ", & " + last.family + (last.initials ? ", " + last.initials : "");
      } else if (authors.length > 20) {
        const first19 = authors.slice(0, 19).map(function(a) {
          return a.family + (a.initials ? ", " + a.initials : "");
        });
        const last = authors[authors.length - 1];
        apaAuthors = first19.join(", ") + ", ... " + last.family + (last.initials ? ", " + last.initials : "");
      }
      let issuePart = "";
      if (vol) {
        issuePart = ", <em>" + rrlEscape(vol) + "</em>" + (issue ? "(" + rrlEscape(issue) + ")" : "") + (pages ? ", " + rrlEscape(pages) : "");
      } else if (pages) {
        issuePart = ", " + rrlEscape(pages);
      }
      return rrlEscape(apaAuthors) + " (" + rrlEscape(year) + "). " + rrlEscape(title) + ". <em>" + rrlEscape(journal) + "</em>" + issuePart + "." + (doiUrl ? " " + rrlEscape(doiUrl) : "");
    }

    async function fetchOpenAlexWorks(opts) {
      const filters = [];
      if (opts.doi) {
        filters.push("doi:https://doi.org/" + opts.doi);
      } else {
        if (opts.yearFrom) filters.push("from_publication_date:" + opts.yearFrom + "-01-01");
        if (opts.yearTo) filters.push("to_publication_date:" + opts.yearTo + "-12-31");
        if (opts.oaOnly) filters.push("is_oa:true");
        if (opts.hasAbstract) filters.push("has_abstract:true");
        if (opts.country) {
          const cKey = opts.countryScope === "publisher"
            ? "primary_location.source.country_code"
            : "authorships.institutions.country_code";
          filters.push(cKey + ":" + opts.country);
        }
        if (opts.workType) filters.push("type:" + opts.workType);
      }

      const params = [];
      if (!opts.doi) {
        const oaQuery = compileQueryForOpenAlex(opts.rawQuery);
        if (oaQuery) params.push("search=" + encodeURIComponent(oaQuery));
      }
      if (filters.length) params.push("filter=" + encodeURIComponent(filters.join(",")));
      if (opts.sortBy === "newest") params.push("sort=publication_date:desc");
      else if (opts.sortBy === "oldest") params.push("sort=publication_date:asc");
      else if (opts.sortBy === "cited") params.push("sort=cited_by_count:desc");
      params.push("per-page=50");

      const url = "https://api.openalex.org/works?" + params.join("&");
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("OpenAlex request failed (" + resp.status + ")");
      const data = await resp.json();
      const list = Array.isArray(data.results) ? data.results : [];

      return list.map(function(w) {
        const doi = normalizeRrlDoi(w.doi);
        const biblio = w.biblio || {};
        const pageStr = biblio.first_page
          ? (biblio.last_page && biblio.last_page !== biblio.first_page ? biblio.first_page + "-" + biblio.last_page : biblio.first_page)
          : "";
        const instCountries = Array.from(new Set(
          (w.authorships || []).flatMap(function(au) {
            return (au.countries || []).concat(
              (au.institutions || []).map(function(inst) { return inst.country_code; }).filter(Boolean)
            );
          })
        ));
        const pubCountry = (w.primary_location && w.primary_location.source && w.primary_location.source.country_code) || "";
        const oaLocMatch = Array.isArray(w.locations)
          ? w.locations.find(function(loc) { return loc && loc.is_oa && loc.pdf_url; })
          : null;
        const pdfUrl =
          (w.best_oa_location && w.best_oa_location.pdf_url) ||
          (w.primary_location && w.primary_location.pdf_url) ||
          (oaLocMatch && oaLocMatch.pdf_url) ||
          (w.open_access && w.open_access.oa_url && /\.pdf(?:$|\?)/i.test(w.open_access.oa_url) ? w.open_access.oa_url : "") ||
          "";

        return {
          id: w.id || doi || w.title,
          doi: doi,
          title: w.title || "Untitled Work",
          authors: (w.authorships || []).map(function(au) {
            return au.author && au.author.display_name ? au.author.display_name : "";
          }).filter(Boolean),
          year: w.publication_year ? String(w.publication_year) : "",
          journal: (w.primary_location && w.primary_location.source && w.primary_location.source.display_name) || "",
          volume: biblio.volume || "",
          issue: biblio.issue || "",
          pages: pageStr,
          workType: w.type || "",
          countries: instCountries,
          pubCountry: pubCountry,
          pdfUrl: pdfUrl,
          citedBy: typeof w.cited_by_count === "number" ? w.cited_by_count : null,
          abstract: reconstructOpenAlexAbstract(w.abstract_inverted_index),
          isOa: Boolean(w.open_access && w.open_access.is_oa),
          url: doi ? "https://doi.org/" + doi : (w.id || ""),
          sources: ["OpenAlex"]
        };
      });
    }

    async function fetchCrossrefWorks(opts) {
      let url;
      if (opts.doi) {
        url = "https://api.crossref.org/works/" + encodeURIComponent(opts.doi);
        const resp = await fetch(url);
        if (!resp.ok) throw new Error("Crossref DOI lookup failed (" + resp.status + ")");
        const data = await resp.json();
        const it = data && data.message;
        return it ? [mapCrossrefItem(it)] : [];
      }

      const crQuery = compileQueryForCrossref(opts.rawQuery);
      if (!crQuery) return [];

      const filters = [];
      if (opts.yearFrom) filters.push("from-pub-date:" + opts.yearFrom);
      if (opts.yearTo) filters.push("until-pub-date:" + opts.yearTo);
      if (opts.hasAbstract) filters.push("has-abstract:true");
      if (opts.workType === "article" || opts.workType === "review") filters.push("type:journal-article");
      else if (opts.workType === "book-chapter") filters.push("type:book-chapter");
      else if (opts.workType === "preprint") filters.push("type:posted-content");

      const params = ["query=" + encodeURIComponent(crQuery), "rows=50"];
      if (filters.length) params.push("filter=" + encodeURIComponent(filters.join(",")));
      if (opts.sortBy === "newest") params.push("sort=published&order=desc");
      else if (opts.sortBy === "oldest") params.push("sort=published&order=asc");
      else if (opts.sortBy === "cited") params.push("sort=is-referenced-by-count&order=desc");

      url = "https://api.crossref.org/works?" + params.join("&");
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("Crossref request failed (" + resp.status + ")");
      const data = await resp.json();
      const items = (data.message && Array.isArray(data.message.items)) ? data.message.items : [];
      return items.map(mapCrossrefItem);
    }

    async function fetchEuropePmcWorks(opts) {
      let q = opts.doi ? ('DOI:"' + opts.doi + '"') : compileQueryForOpenAlex(opts.rawQuery);
      if (!q) return [];
      if (!opts.doi && (opts.yearFrom || opts.yearTo)) {
        const y1 = opts.yearFrom || 1800, y2 = opts.yearTo || new Date().getFullYear();
        q = "(" + q + ") AND PUB_YEAR:[" + y1 + " TO " + y2 + "]";
      }
      if (!opts.doi && opts.oaOnly) q = "(" + q + ") AND OPEN_ACCESS:y";
      let sortParam = "";
      if (opts.sortBy === "cited") sortParam = "&sort=" + encodeURIComponent("CITED desc");
      else if (opts.sortBy === "newest") sortParam = "&sort=" + encodeURIComponent("P_PDATE_D desc");

      const url = "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=" + encodeURIComponent(q) + "&resultType=core&format=json&pageSize=30" + sortParam;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("Europe PMC request failed (" + resp.status + ")");
      const data = await resp.json();
      const list = (data.resultList && Array.isArray(data.resultList.result)) ? data.resultList.result : [];

      return list.map(function(r) {
        const doi = normalizeRrlDoi(r.doi);
        const authors = (r.authorList && Array.isArray(r.authorList.author))
          ? r.authorList.author.map(function(a) { return { given: a.firstName || "", family: a.lastName || a.fullName || "" }; })
          : String(r.authorString || "").split(",").map(function(s) { return s.trim(); }).filter(Boolean);
        const ftList = (r.fullTextUrlList && Array.isArray(r.fullTextUrlList.fullTextUrl)) ? r.fullTextUrlList.fullTextUrl : [];
        const pdfObj = ftList.find(function(u) { return u && u.documentStyle === "pdf" && u.url; });
        const jInfo = r.journalInfo || {};
        return {
          id: r.id || doi || r.title, doi: doi,
          title: cleanCrossrefAbstract(r.title || "Untitled Work"),
          authors: authors, year: r.pubYear ? String(r.pubYear) : "",
          journal: (jInfo.journal && jInfo.journal.title) || r.journalTitle || "",
          volume: jInfo.volume || "", issue: jInfo.issue || "", pages: r.pageInfo || "",
          workType: r.pubType || "", countries: [], pubCountry: "",
          pdfUrl: pdfObj ? pdfObj.url : "",
          citedBy: typeof r.citedByCount === "number" ? r.citedByCount : null,
          abstract: cleanCrossrefAbstract(r.abstractText || ""),
          isOa: r.isOpenAccess === "Y",
          url: doi ? "https://doi.org/" + doi : (r.pmcid ? "https://europepmc.org/article/PMC/" + r.pmcid : ""),
          sources: ["Europe PMC"]
        };
      });
    }

    async function fetchDoajWorks(opts) {
      const q = opts.doi ? ("doi:" + opts.doi) : compileQueryForCrossref(opts.rawQuery);
      if (!q) return [];
      const url = "https://doaj.org/api/search/articles/" + encodeURIComponent(q) + "?pageSize=25";
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("DOAJ request failed (" + resp.status + ")");
      const data = await resp.json();
      const list = Array.isArray(data.results) ? data.results : [];

      return list.map(function(rec) {
        const bib = rec.bibjson || {};
        const doiObj = (bib.identifier || []).find(function(id) { return id && id.type === "doi"; });
        const doi = normalizeRrlDoi(doiObj ? doiObj.id : "");
        const links = Array.isArray(bib.link) ? bib.link : [];
        const fullObj = links.find(function(l) { return l && l.type === "fulltext" && l.url; }) || links[0];
        const j = bib.journal || {};
        const pg = (bib.start_page && bib.end_page) ? (bib.start_page + "-" + bib.end_page) : (bib.start_page || "");
        return {
          id: rec.id || doi || bib.title, doi: doi,
          title: bib.title || "Untitled Work",
          authors: (bib.author || []).map(function(a) { return a.name || ""; }).filter(Boolean),
          year: bib.year ? String(bib.year) : "",
          journal: j.title || "", volume: j.volume || "", issue: j.number || "", pages: pg,
          workType: "article", countries: j.country ? [j.country] : [], pubCountry: j.country || "",
          pdfUrl: (fullObj && /\.pdf(?:$|\?)/i.test(fullObj.url)) ? fullObj.url : "",
          citedBy: null, abstract: cleanCrossrefAbstract(bib.abstract || ""), isOa: true,
          url: doi ? "https://doi.org/" + doi : (fullObj ? fullObj.url : ""),
          sources: ["DOAJ"]
        };
      });
    }
  
    function mapCrossrefItem(it) {
      const doi = normalizeRrlDoi(it.DOI);
      const dateParts = (it.published && it.published["date-parts"] && it.published["date-parts"][0]) ||
        (it["published-print"] && it["published-print"]["date-parts"] && it["published-print"]["date-parts"][0]) ||
        [];
      const year = dateParts[0] ? String(dateParts[0]) : "";
      const containerTitle = Array.isArray(it["container-title"]) ? it["container-title"][0] : (it["container-title"] || "");
      const title = Array.isArray(it.title) ? it.title[0] : (it.title || "Untitled Work");
      const authors = (it.author || []).map(function(a) {
        return { given: a.given || "", family: a.family || "" };
      });
      const pdfLinkObj = Array.isArray(it.link)
        ? it.link.find(function(lk) {
            return lk && lk.URL && (
              (lk["content-type"] || "").toLowerCase() === "application/pdf" ||
              /\.pdf(?:$|\?)/i.test(lk.URL)
            );
          })
        : null;
      const pdfUrl = pdfLinkObj ? pdfLinkObj.URL : "";

      return {
        id: doi || it.URL || title,
        doi: doi,
        title: title,
        authors: authors,
        year: year,
        journal: containerTitle,
        volume: it.volume || "",
        issue: it.issue || "",
        pages: it.page || "",
        workType: it.type || "",
        countries: [],
        pubCountry: "",
        pdfUrl: pdfUrl,
        citedBy: typeof it["is-referenced-by-count"] === "number" ? it["is-referenced-by-count"] : null,
        abstract: cleanCrossrefAbstract(it.abstract),
        isOa: false,
        url: doi ? "https://doi.org/" + doi : (it.URL || ""),
        sources: ["Crossref"]
      };
    }

    function mergeDeduplicateRrl(records) {
      const map = new Map();
      records.forEach(function(rec) {
        const normTitle = String(rec.title || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
        const key = rec.doi ? "doi:" + rec.doi : "t:" + normTitle + ":" + (rec.year || "");
        if (!map.has(key)) {
          map.set(key, Object.assign({}, rec, { sources: rec.sources.slice() }));
        } else {
          const existing = map.get(key);
          rec.sources.forEach(function(s) {
            if (existing.sources.indexOf(s) === -1) existing.sources.push(s);
          });
          if (!existing.abstract && rec.abstract) existing.abstract = rec.abstract;
          if (!existing.volume && rec.volume) existing.volume = rec.volume;
          if (!existing.issue && rec.issue) existing.issue = rec.issue;
          if (!existing.pages && rec.pages) existing.pages = rec.pages;
          if (!existing.journal && rec.journal) existing.journal = rec.journal;
          if (!existing.pubCountry && rec.pubCountry) existing.pubCountry = rec.pubCountry;
          if (!existing.pdfUrl && rec.pdfUrl) existing.pdfUrl = rec.pdfUrl;
          if (existing.citedBy === null && rec.citedBy !== null) existing.citedBy = rec.citedBy;
          else if (rec.citedBy !== null && rec.citedBy > existing.citedBy) existing.citedBy = rec.citedBy;
          if ((!existing.countries || !existing.countries.length) && rec.countries && rec.countries.length) {
            existing.countries = rec.countries.slice();
          }
        }
      });
      return Array.from(map.values());
    }

    function applyPostFiltersAndSort(records, opts) {
      const isBoolQuery = !opts.doi && hasExplicitBooleanSyntax(opts.rawQuery);

      const filtered = records.filter(function(item) {
        const yr = parseInt(item.year, 10);
        if (opts.yearFrom && !isNaN(yr) && yr < opts.yearFrom) return false;
        if (opts.yearTo && !isNaN(yr) && yr > opts.yearTo) return false;
        if (opts.oaOnly && !item.isOa) return false;
        if (opts.hasAbstract && !item.abstract) return false;
        if (opts.minCitations && (item.citedBy === null || item.citedBy < opts.minCitations)) return false;
        if (opts.journalFilter) {
          if ((item.journal || "").toLowerCase().indexOf(opts.journalFilter.toLowerCase()) === -1) return false;
        }
        if (opts.country) {
          if (opts.countryScope === "publisher") {
            if (item.pubCountry !== opts.country) return false;
          } else {
            if (!item.countries || item.countries.indexOf(opts.country) === -1) return false;
          }
        }
        if (opts.workType) {
          const wt = (item.workType || "").toLowerCase();
          if (opts.workType === "article" && wt && wt !== "article" && wt !== "journal-article") return false;
          if (opts.workType !== "article" && wt && wt.indexOf(opts.workType) === -1) return false;
        }
        // Apply full Boolean evaluation on Crossref-only records (OpenAlex already applies Boolean on fulltext)
        if (isBoolQuery && item.sources.indexOf("OpenAlex") === -1) {
          const haystack = ((item.title || "") + " " + (item.abstract || "") + " " + (item.journal || "")).toLowerCase();
          if (!evaluateBooleanOnText(haystack, opts.rawQuery)) return false;
        }
        return true;
      });

      if (opts.sortBy === "newest") {
        filtered.sort(function(a, b) { return (parseInt(b.year, 10) || 0) - (parseInt(a.year, 10) || 0); });
      } else if (opts.sortBy === "oldest") {
        filtered.sort(function(a, b) { return (parseInt(a.year, 10) || 9999) - (parseInt(b.year, 10) || 9999); });
      } else if (opts.sortBy === "cited") {
        filtered.sort(function(a, b) { return (b.citedBy || 0) - (a.citedBy || 0); });
      }
      return filtered;
    }

    function countActiveRrlFilters() {
      let n = 0;
      if (document.getElementById("rrlCountry")?.value) n++;
      if (document.getElementById("rrlWorkType")?.value) n++;
      if ((document.getElementById("rrlJournalFilter")?.value || "").trim()) n++;
      if ((document.getElementById("rrlSortBy")?.value || "relevance") !== "relevance") n++;
      if (buildBooleanExpression()) n++;
      if (parseInt(document.getElementById("rrlMinCitations")?.value || "0", 10) > 0) n++;
      return n;
    }

    function updateAdvFilterBtnLabel() {
      const lbl = document.getElementById("rrlToggleAdvLabel");
      if (!lbl) return;
      const cnt = countActiveRrlFilters();
      lbl.textContent = cnt > 0 ? "Filters & Boolean (" + cnt + ")" : "Filters & Boolean";
    }

    function isRrlSaved(item) {
      const normDoi = normalizeRrlDoi(item.doi);
      return rrlState.saved.some(function(s) {
        if (normDoi && normalizeRrlDoi(s.doi) === normDoi) return true;
        return String(s.title || "").toLowerCase() === String(item.title || "").toLowerCase() && (s.year || "") === (item.year || "");
      });
    }

    function saveRrlSavedList() {
      try {
        localStorage.setItem(RRL_STORAGE_KEY, JSON.stringify(rrlState.saved));
      } catch (e) {}
    }

    function renderRrlSavedList() {
      const listEl = document.getElementById("rrlSavedList");
      const countEl = document.getElementById("rrlSavedCount");
      if (countEl) countEl.textContent = String(rrlState.saved.length);
      if (!listEl) return;

      if (!rrlState.saved.length) {
        listEl.innerHTML = '<div style="font-size:0.78rem;color:var(--text-muted);">No papers saved yet.</div>';
        return;
      }

      listEl.innerHTML = rrlState.saved.map(function(item, idx) {
        const citeHtml = formatRrlCitation(item, rrlState.style);
        return '<div class="history-item">' +
          '<div class="history-item-head"><span>' + rrlEscape(item.year || "n.d.") + " • " + rrlEscape(item.journal || "Literature") + '</span><button type="button" class="btn-small" data-rrl-remove="' + idx + '">Remove</button></div>' +
          '<div style="font-size:0.78rem;line-height:1.45;margin-top:4px;">' + citeHtml + "</div>" +
        "</div>";
      }).join("");
    }

    function renderRrlResults() {
      const listEl = document.getElementById("rrlResultsList");
      const pagerEl = document.getElementById("rrlPaginationBar");
      const infoEl = document.getElementById("rrlPageInfo");
      const prevBtn = document.getElementById("rrlPrevPageBtn");
      const nextBtn = document.getElementById("rrlNextPageBtn");
      if (!listEl) return;

      const total = rrlState.results.length;
      if (!total) {
        listEl.innerHTML = '<div class="res-note" style="margin-top:0;border-top:none;">No matching works found. Try broader keywords, wider years, or resetting filters.</div>';
        if (pagerEl) pagerEl.style.display = "none";
        return;
      }

      const perPage = rrlState.perPage || 10;
      const totalPages = Math.max(1, Math.ceil(total / perPage));
      if (rrlState.page > totalPages) rrlState.page = totalPages;
      if (rrlState.page < 1) rrlState.page = 1;

      const startIdx = (rrlState.page - 1) * perPage;
      const endIdx = Math.min(total, startIdx + perPage);
      const pageItems = rrlState.results.slice(startIdx, endIdx);

      listEl.innerHTML = pageItems.map(function(item, offsetIdx) {
        const globalIdx = startIdx + offsetIdx;
        const saved = isRrlSaved(item);
        const citeHtml = formatRrlCitation(item, rrlState.style);
        const badgeList = (item.sources || []).map(function(src) {
          return '<span class="fg-badge">' + rrlEscape(src) + "</span>";
        });
        if (item.citedBy !== null) {
          badgeList.push('<span class="fg-badge">Cited: ' + item.citedBy + "</span>");
        }
        if (item.pubCountry) {
          badgeList.push('<span class="fg-badge">Pub: ' + rrlEscape(item.pubCountry) + "</span>");
        } else if (item.countries && item.countries.length) {
          badgeList.push('<span class="fg-badge">' + rrlEscape(item.countries.slice(0, 2).join(", ")) + "</span>");
        }

        const safePdfUrl = item.pdfUrl && /^https?:\/\//i.test(item.pdfUrl) ? item.pdfUrl : "";
        const pdfBtnHtml = safePdfUrl
          ? '<a href="' + rrlEscape(safePdfUrl) + '" target="_blank" rel="noopener noreferrer" class="rrl-pdf-btn" title="Open or Download PDF">' +
              '<svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>' +
              "<span>PDF</span>" +
            "</a>"
          : "";

        return '<div class="rrl-result-card">' +
          '<div class="rrl-result-head">' +
            '<div class="rrl-result-title">' + rrlEscape(item.title) + "</div>" +
            '<div class="rrl-card-actions">' +
              pdfBtnHtml +
              '<button type="button" class="btn-small" data-rrl-copy="' + globalIdx + '">Copy Cite</button>' +
              '<button type="button" class="btn-small" data-rrl-save="' + globalIdx + '">' + (saved ? "Saved ✓" : "+ Save") + "</button>" +
            "</div>" +
          "</div>" +
          '<div class="rrl-badges-row">' + badgeList.join(" ") + "</div>" +
          (item.abstract ? '<div class="rrl-abstract">' + rrlEscape(item.abstract.slice(0, 320)) + (item.abstract.length > 320 ? "…" : "") + "</div>" : "") +
          '<div class="rrl-cite-box">' + citeHtml + "</div>" +
          (item.url ? '<div style="margin-top:6px;font-size:0.74rem;"><a href="' + rrlEscape(item.url) + '" target="_blank" rel="noopener noreferrer" class="news-link">View Source ' + UI_ICONS.arrowUpRight + "</a></div>" : "") +
        "</div>";
      }).join("");

      if (pagerEl) {
        pagerEl.style.display = total > perPage ? "flex" : "none";
        if (infoEl) infoEl.textContent = "Showing " + (startIdx + 1) + "–" + endIdx + " of " + total + " (Page " + rrlState.page + " of " + totalPages + ")";
        if (prevBtn) prevBtn.disabled = rrlState.page <= 1;
        if (nextBtn) nextBtn.disabled = rrlState.page >= totalPages;
      }
    }

    async function runRrlSearch() {
      const qEl = document.getElementById("rrlQueryInput");
      const statusEl = document.getElementById("rrlStatusBar");
      const useOa = document.getElementById("rrlSrcOpenAlex");
      const useCr = document.getElementById("rrlSrcCrossref");
      const useEpmc = document.getElementById("rrlSrcEuropePmc");
      const useDoaj = document.getElementById("rrlSrcDoaj");
      if (!qEl || !statusEl) return;
      const rawQuery = qEl.value.trim();
      if (!rawQuery) { statusEl.textContent = "Enter a search query, DOI, or Boolean expression first."; return; }

      const fetchOa = useOa ? useOa.checked : true;
      const fetchCr = useCr ? useCr.checked : true;
      const fetchEpmc = useEpmc ? useEpmc.checked : false;
      const fetchDoaj = useDoaj ? useDoaj.checked : false;
      if (!fetchOa && !fetchCr && !fetchEpmc && !fetchDoaj) { statusEl.textContent = "Select at least one literature source."; return; }

      const yearFromRaw = document.getElementById("rrlYearFrom")?.value;
      const yearToRaw = document.getElementById("rrlYearTo")?.value;
      const opts = {
        rawQuery: rawQuery, doi: detectDoiQuery(rawQuery),
        yearFrom: yearFromRaw ? parseInt(yearFromRaw, 10) : null,
        yearTo: yearToRaw ? parseInt(yearToRaw, 10) : null,
        oaOnly: Boolean(document.getElementById("rrlOaOnly")?.checked),
        hasAbstract: Boolean(document.getElementById("rrlHasAbstract")?.checked),
        country: document.getElementById("rrlCountry")?.value || "",
        countryScope: document.getElementById("rrlCountryScope")?.value || "institution",
        workType: document.getElementById("rrlWorkType")?.value || "",
        journalFilter: (document.getElementById("rrlJournalFilter")?.value || "").trim(),
        sortBy: document.getElementById("rrlSortBy")?.value || "relevance",
        minCitations: parseInt(document.getElementById("rrlMinCitations")?.value || "0", 10)
      };

      const skipCrossrefReason = !opts.doi && (opts.country || opts.oaOnly) ? (opts.country ? "Country" : "Open Access") : "";
      const rrlBtn = document.getElementById("rrlSearchBtn");
      if (rrlBtn) rrlBtn.disabled = true;
      statusEl.textContent = "Searching literature…";

      try {
        const tasks = [];
        if (fetchOa) tasks.push(fetchOpenAlexWorks(opts));
        if (fetchCr && !skipCrossrefReason) tasks.push(fetchCrossrefWorks(opts));
        if (fetchEpmc && !opts.country) tasks.push(fetchEuropePmcWorks(opts));
        if (fetchDoaj && !opts.country) tasks.push(fetchDoajWorks(opts));

        if (!tasks.length) {
          rrlState.results = [];
          renderRrlResults();
          statusEl.textContent = skipCrossrefReason + " filtering requires OpenAlex. Enable OpenAlex to run this filter.";
          return;
        }

        const settled = await Promise.allSettled(tasks);
        const combined = [], errors = [];
        settled.forEach(function(res) {
          if (res.status === "fulfilled") combined.push.apply(combined, res.value);
          else errors.push(res.reason && res.reason.message ? res.reason.message : "Source error");
        });

        rrlState.rawResults = mergeDeduplicateRrl(combined);
        rrlState.lastOpts = opts;
        rrlState.results = applyPostFiltersAndSort(rrlState.rawResults, opts);
        rrlState.page = 1;
        renderActiveRrlFilterChips();
        renderRrlResults();

        const yrSpan = (opts.yearFrom || opts.yearTo) ? (" [" + (opts.yearFrom || "any") + "–" + (opts.yearTo || "now") + "]") : "";
        const notes = [];
        if (skipCrossrefReason) notes.push("OpenAlex only for " + skipCrossrefReason + " filter");
        if (errors.length) notes.push(errors.join("; "));
        statusEl.textContent = "Found " + rrlState.results.length + ' unique record(s) for "' + rawQuery + '"' + (notes.length ? " (" + notes.join("; ") + ")." : ".");

        const snapshotOpts = Object.assign({}, opts, { fetchOa: fetchOa, fetchCr: fetchCr, fetchEpmc: fetchEpmc, fetchDoaj: fetchDoaj });
        logCalculation("RRL Finder", '"' + rawQuery + '"' + yrSpan + " → " + rrlState.results.length + " result(s)", {
          type: "rrl",
          snapshot: snapshotOpts
        });
      } finally {
        if (rrlBtn) rrlBtn.disabled = false;
      }
    }

    function exportRrlBibtex() {
      if (!rrlState.saved.length) return;
      const entries = rrlState.saved.map(function(item, idx) {
        const firstAuth = parseAuthorName((item.authors || [])[0]);
        const keyBase = ((firstAuth.family || "ref") + (item.year || "") + "_" + (idx + 1)).replace(/[^a-zA-Z0-9_]/g, "");
        const authorsBib = (item.authors || []).map(function(a) {
          const p = parseAuthorName(a);
          return p.family && p.given ? p.family + ", " + p.given : (p.family || String(a));
        }).join(" and ");
        const lines = [
          "@article{" + keyBase + ",",
          "  title = {" + (item.title || "").replace(/[{}]/g, "") + "},",
          "  author = {" + authorsBib.replace(/[{}]/g, "") + "},",
          "  journal = {" + (item.journal || "").replace(/[{}]/g, "") + "}"
        ];
        if (item.year) lines.push("  year = {" + item.year + "},");
        if (item.volume) lines.push("  volume = {" + item.volume + "},");
        if (item.issue) lines.push("  number = {" + item.issue + "},");
        if (item.pages) lines.push("  pages = {" + item.pages + "},");
        if (item.doi) lines.push("  doi = {" + normalizeRrlDoi(item.doi) + "},");
        lines.push("}");
        return lines.join("\n");
      }).join("\n\n");

      const blob = new Blob([entries], { type: "application/x-bibtex;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "labassist-rrl.bib";
      a.click();
      URL.revokeObjectURL(url);
    }

    function exportRrlMarkdownMatrix() {
      if (!rrlState.saved.length) return;
      const rows = rrlState.saved.map(function(item) {
        const plainCite = formatRrlCitation(item, rrlState.style).replace(/<[^>]+>/g, "");
        const linkStr = item.doi ? "https://doi.org/" + normalizeRrlDoi(item.doi) : (item.url || "");
        return "| " +
          (item.title || "").replace(/\|/g, "\\|") + " | " +
          (item.year || "") + " | " +
          (item.journal || "").replace(/\|/g, "\\|") + " | " +
          linkStr + " | " +
          plainCite.replace(/\|/g, "\\|") + " |";
      });
      const md = [
        "| Title | Year | Journal | DOI / Link | Formatted Citation (" + rrlState.style.toUpperCase() + ") |",
        "| --- | --- | --- | --- | --- |",
        rows.join("\n")
      ].join("\n");

      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "labassist-rrl-matrix.md";
      a.click();
      URL.revokeObjectURL(url);
    }

    function exportRrlRis() {
      if (!rrlState.saved.length) return;
      const ris = rrlState.saved.map(function(item) {
        const lines = ["TY  - JOUR", "TI  - " + (item.title || "Untitled")];
        (item.authors || []).forEach(function(a) {
          const p = parseAuthorName(a);
          lines.push("AU  - " + (p.family && p.given ? (p.family + ", " + p.given) : (p.family || String(a))));
        });
        if (item.journal) lines.push("JO  - " + item.journal);
        if (item.year) lines.push("PY  - " + item.year);
        if (item.volume) lines.push("VL  - " + item.volume);
        if (item.issue) lines.push("IS  - " + item.issue);
        if (item.pages) lines.push("SP  - " + item.pages);
        if (item.doi) lines.push("DO  - " + normalizeRrlDoi(item.doi));
        if (item.url) lines.push("UR  - " + item.url);
        lines.push("ER  - ");
        return lines.join("\n");
      }).join("\n\n");
      const blob = new Blob([ris], { type: "application/x-research-info-systems;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "labassist-rrl.ris"; a.click();
      URL.revokeObjectURL(url);
    }

    function renderActiveRrlFilterChips() {
      const bar = document.getElementById("rrlActiveFiltersBar");
      if (!bar) return;
      const chips = [];
      const add = function(id, lbl, clearFn) { chips.push({ id: id, lbl: lbl, clear: clearFn }); };
      if (document.getElementById("rrlOaOnly")?.checked) add("oa", "OA Only", function() { document.getElementById("rrlOaOnly").checked = false; });
      if (document.getElementById("rrlHasAbstract")?.checked) add("abs", "Has Abstract", function() { document.getElementById("rrlHasAbstract").checked = false; });
      const mc = parseInt(document.getElementById("rrlMinCitations")?.value || "0", 10);
      if (mc > 0) add("mc", "Cited ≥ " + mc, function() { document.getElementById("rrlMinCitations").value = "0"; });
      const ctry = document.getElementById("rrlCountry")?.value;
      if (ctry) add("ctry", "Country: " + ctry, function() { document.getElementById("rrlCountry").value = ""; });
      const j = (document.getElementById("rrlJournalFilter")?.value || "").trim();
      if (j) add("j", "Journal: " + j, function() { document.getElementById("rrlJournalFilter").value = ""; });
      bar.style.display = chips.length ? "flex" : "none";
      bar.innerHTML = chips.map(function(c, i) { return '<button type="button" class="chip-btn" data-clear-chip="' + i + '">' + rrlEscape(c.lbl) + " ✕</button>"; }).join("");
      bar.querySelectorAll("[data-clear-chip]").forEach(function(b) {
        b.addEventListener("click", function() {
          chips[parseInt(b.dataset.clearChip, 10)].clear();
          updateAdvFilterBtnLabel();
          refilterRrlLocally();
        });
      });
    }

    function refilterRrlLocally() {
      renderActiveRrlFilterChips();
      if (!rrlState.rawResults.length) return;
      const opts = Object.assign({}, rrlState.lastOpts || {}, {
        oaOnly: Boolean(document.getElementById("rrlOaOnly")?.checked),
        hasAbstract: Boolean(document.getElementById("rrlHasAbstract")?.checked),
        journalFilter: (document.getElementById("rrlJournalFilter")?.value || "").trim(),
        sortBy: document.getElementById("rrlSortBy")?.value || "relevance",
        minCitations: parseInt(document.getElementById("rrlMinCitations")?.value || "0", 10)
      });
      rrlState.results = applyPostFiltersAndSort(rrlState.rawResults, opts);
      rrlState.page = 1;
      renderRrlResults();
    }
  
    function setupRrlFinder() {
      const styleSel = document.getElementById("rrlCiteStyle");
      if (styleSel) {
        if (typeof photonSettings !== "undefined" && photonSettings.rrlStyle) {
          styleSel.value = photonSettings.rrlStyle;
        }
        rrlState.style = styleSel.value || "apa7";
        styleSel.addEventListener("change", function() {
          rrlState.style = styleSel.value;
          if (typeof photonSettings !== "undefined") {
            photonSettings.rrlStyle = styleSel.value;
            savePhotonSettings();
            const sSel = document.getElementById("setRrlStyle");
            if (sSel) sSel.value = styleSel.value;
          }
          renderRrlResults();
          renderRrlSavedList();
        });
      }

      const perPageSel = document.getElementById("rrlPerPage");
      if (perPageSel) {
        rrlState.perPage = parseInt(perPageSel.value, 10) || 10;
        perPageSel.addEventListener("change", function() {
          rrlState.perPage = parseInt(perPageSel.value, 10) || 10;
          rrlState.page = 1;
          renderRrlResults();
        });
      }

      const toggleAdvBtn = document.getElementById("rrlToggleAdvBtn");
      const advPanel = document.getElementById("rrlAdvPanel");
      if (toggleAdvBtn && advPanel) {
        toggleAdvBtn.addEventListener("click", function() {
          const isOpen = advPanel.style.display !== "none";
          advPanel.style.display = isOpen ? "none" : "block";
          toggleAdvBtn.setAttribute("aria-expanded", String(!isOpen));
        });
      }

      function refreshBoolPreview() {
        const prevEl = document.getElementById("rrlBoolPreview");
        if (!prevEl) return;
        const expr = buildBooleanExpression();
        prevEl.textContent = expr ? "Query: " + expr : "Fill fields above to build a Boolean query.";
        updateAdvFilterBtnLabel();
      }

      ["rrlBoolAnd", "rrlBoolOr", "rrlBoolPhrase", "rrlBoolNot"].forEach(function(id) {
        const el = document.getElementById(id);
        if (el) el.addEventListener("input", refreshBoolPreview);
      });
      ["rrlCountry", "rrlCountryScope", "rrlWorkType", "rrlSortBy"].forEach(function(id) {
        onEl(id, "change", updateAdvFilterBtnLabel);
      });
      onEl("rrlJournalFilter", "input", updateAdvFilterBtnLabel);
      refreshBoolPreview();

      onEl("rrlResetFiltersBtn", "click", function() {
        ["rrlCountry", "rrlWorkType", "rrlJournalFilter", "rrlBoolAnd", "rrlBoolOr", "rrlBoolPhrase", "rrlBoolNot"].forEach(function(id) {
          const el = document.getElementById(id);
          if (el) el.value = "";
        });
        const scopeEl = document.getElementById("rrlCountryScope");
        const sortEl = document.getElementById("rrlSortBy");
        if (scopeEl) scopeEl.value = "institution";
        if (sortEl) sortEl.value = "relevance";
        refreshBoolPreview();
      });

      onEl("rrlApplyBoolBtn", "click", function() {
        const expr = buildBooleanExpression();
        const qInput = document.getElementById("rrlQueryInput");
        if (expr && qInput) {
          qInput.value = expr;
          runRrlSearch();
        }
      });

      onEl("rrlPrevPageBtn", "click", function() {
        if (rrlState.page > 1) {
          rrlState.page -= 1;
          renderRrlResults();
        }
      });

      onEl("rrlNextPageBtn", "click", function() {
        const totalPages = Math.max(1, Math.ceil(rrlState.results.length / (rrlState.perPage || 10)));
        if (rrlState.page < totalPages) {
          rrlState.page += 1;
          renderRrlResults();
        }
      });

      onEl("rrlSearchBtn", "click", runRrlSearch);
      const qInput = document.getElementById("rrlQueryInput");
      if (qInput) {
        qInput.addEventListener("keydown", function(e) {
          if (e.key === "Enter") {
            e.preventDefault();
            runRrlSearch();
          }
        });
      }

      onEl("rrlResultsList", "click", function(e) {
        const absEl = e.target.closest(".rrl-abstract");
        if (absEl) { absEl.classList.toggle("expanded"); return; }
        const copyBtn = e.target.closest("[data-rrl-copy]");
        if (copyBtn) {
          const item = rrlState.results[parseInt(copyBtn.dataset.rrlCopy, 10)];
          if (!item) return;
          const plain = formatRrlCitation(item, rrlState.style).replace(/<[^>]+>/g, "");
          copyTextModern(plain, function() {
            copyBtn.textContent = "Copied";
            setTimeout(function() { copyBtn.textContent = "Copy Cite"; }, 1100);
          });
          return;
        }
        const btn = e.target.closest("[data-rrl-save]");
        if (!btn) return;
        const item = rrlState.results[parseInt(btn.dataset.rrlSave, 10)];
        if (!item || isRrlSaved(item)) return;
        rrlState.saved.push(item);
        saveRrlSavedList();
        renderRrlResults();
        renderRrlSavedList();
      });

      onEl("rrlSavedList", "click", function(e) {
        const btn = e.target.closest("[data-rrl-remove]");
        if (!btn) return;
        const idx = parseInt(btn.dataset.rrlRemove, 10);
        if (idx >= 0 && idx < rrlState.saved.length) {
          rrlState.saved.splice(idx, 1);
          saveRrlSavedList();
          renderRrlResults();
          renderRrlSavedList();
        }
      });

      onEl("rrlExportBtn", "click", function() {
        const fmt = document.getElementById("rrlExportFormatSelect")?.value || "bib";
        if (fmt === "bib") exportRrlBibtex();
        else if (fmt === "md") exportRrlMarkdownMatrix();
        else if (fmt === "ris") exportRrlRis();
      });
      ["rrlOaOnly", "rrlHasAbstract", "rrlSortBy", "rrlMinCitations"].forEach(function(id) {
        onEl(id, "change", refilterRrlLocally);
      });
      onEl("rrlJournalFilter", "input", refilterRrlLocally);
      bindTwoTapConfirm("rrlClearSavedBtn", function() {
        rrlState.saved = [];
        saveRrlSavedList();
        renderRrlResults();
        renderRrlSavedList();
        showPhotonToast("Saved reading list cleared");
      }, "Confirm?");
      function updateRrlReadyStatus() {
        const statusEl = document.getElementById("rrlStatusBar");
        if (!statusEl) return;
        const selected = [
          ["rrlSrcOpenAlex", "OpenAlex"],
          ["rrlSrcCrossref", "Crossref"],
          ["rrlSrcEuropePmc", "Europe PMC"],
          ["rrlSrcDoaj", "DOAJ"]
        ]
          .filter(function(pair) { return Boolean(document.getElementById(pair[0])?.checked); })
          .map(function(pair) { return pair[1]; });

        if (!selected.length) {
          statusEl.textContent = "Select at least one literature source.";
        } else if (selected.length === 1) {
          statusEl.textContent = "Ready to search " + selected[0] + ".";
        } else {
          const last = selected.pop();
          statusEl.textContent = "Ready to search " + selected.join(", ") + ", and " + last + ".";
        }
      }

      ["rrlSrcOpenAlex", "rrlSrcCrossref", "rrlSrcEuropePmc", "rrlSrcDoaj"].forEach(function(id) {
        onEl(id, "change", updateRrlReadyStatus);
      });
      updateRrlReadyStatus();

      restoreRrlFromSnapshot = function(snap) {
        document.getElementById("rrlQueryInput").value = snap.rawQuery || "";
        document.getElementById("rrlYearFrom").value = snap.yearFrom || "";
        document.getElementById("rrlYearTo").value = snap.yearTo || "";
        document.getElementById("rrlOaOnly").checked = Boolean(snap.oaOnly);
        document.getElementById("rrlHasAbstract").checked = Boolean(snap.hasAbstract);
        document.getElementById("rrlCountry").value = snap.country || "";
        document.getElementById("rrlCountryScope").value = snap.countryScope || "institution";
        document.getElementById("rrlWorkType").value = snap.workType || "";
        document.getElementById("rrlJournalFilter").value = snap.journalFilter || "";
        document.getElementById("rrlSortBy").value = snap.sortBy || "relevance";
        document.getElementById("rrlMinCitations").value = String(snap.minCitations || 0);
        document.getElementById("rrlSrcOpenAlex").checked = Boolean(snap.fetchOa);
        document.getElementById("rrlSrcCrossref").checked = Boolean(snap.fetchCr);
        const epmcEl = document.getElementById("rrlSrcEuropePmc");
        const doajEl = document.getElementById("rrlSrcDoaj");
        if (epmcEl) epmcEl.checked = Boolean(snap.fetchEpmc);
        if (doajEl) doajEl.checked = Boolean(snap.fetchDoaj);
        updateAdvFilterBtnLabel();
        runRrlSearch();
      };
      
      reloadRrlFromStorage = function() {
        try {
          const parsed = JSON.parse(localStorage.getItem(RRL_STORAGE_KEY) || "[]");
          rrlState.saved = Array.isArray(parsed) ? parsed : [];
        } catch (e) {
          rrlState.saved = [];
        }
        renderRrlResults();
        renderRrlSavedList();
      };
      window._openRrlSearch = function(queryStr) {
        const qEl = document.getElementById("rrlQueryInput");
        if (qEl) qEl.value = queryStr;
        switchView("labassist");
        activateLabSubtab("rrl");
        runRrlSearch();
      };

      setupFinderAutocomplete("rrlQueryInput", {
        minLen: 3,
        fetchSuggestions: async function(q, signal) {
          const works = await fetchOpenAlexAutocomplete(q, signal);
          const groups = [];
          if (works.length) {
            groups.push({
              label: "OpenAlex Works",
              items: works.map(function(w) {
                const subParts = [];
                if (w.hint) subParts.push(w.hint);
                if (w.cited !== null) subParts.push("Cited: " + w.cited);
                return {
                  title: w.title,
                  sub: subParts.join(" • "),
                  tag: w.doi ? "DOI" : "Paper",
                  onPick: function() {
                    document.getElementById("rrlQueryInput").value = w.doi || w.title;
                    runRrlSearch();
                  }
                };
              })
            });
          }
          return { groups: groups, dym: [] };
        }
      });
      renderCalcHistory();
      renderRrlSavedList();
    }
    
  setupRrlFinder();
  }
}
