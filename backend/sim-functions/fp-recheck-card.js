// GENERATED from backend/lib/frontpage.js by backend/scripts/build-sim-functions.mjs. Do not edit here.
// Recheck card (attempt 2). Only when Check card says needs_agent_repair; after the repair agent re-did its output using repair_prompt. Output: card_row (always), checks with attempt 2, log.

// Frontpage deterministic core: the code that checks the agents' work.
// No imports and no I/O, so the same file runs under `node --test` and inside Sim Function blocks
// (backend/scripts/build-sim-functions.mjs prepends it to each block file). Model output is untrusted:
// quotes, dates, order matches, wording, rule use and run counts are decided here, not by a model.
// Shapes follow docs/contract.md (fp_patients, fp_documents, fp_orders, fp_cards, fp_runs, fp_rules).

var FP = (function () {
  const PHONE = "(555) 010-0142";
  const SUMMARY_MAX_WORDS = 35;
  const SUMMARY_SECTIONS = ["IMPRESSION", "INTERPRETATION", "DIAGNOSIS", "DISCHARGE PLAN", "RECOMMENDATIONS", "PLAN"];
  const SUMMARY_NAME = { imaging: "IMPRESSION", lab: "INTERPRETATION", pathology: "DIAGNOSIS", discharge: "DISCHARGE PLAN", specialist_letter: "RECOMMENDATIONS", ed_note: "IMPRESSION" };
  const ALARMING = /\b(cancer|malignan\w*|tumou?r|carcinoma)\b/i;
  const URG = { routine: 0, soon: 1, urgent: 2 };
  const CHECK_ORDER = ["quote_in_document", "due_date_math", "existing_order_lookup", "summary_length", "email_safe_wording", "rule_ids_exist", "timing_change_has_rule"];
  // Who repairs a failed check: an agent (needs another model call) or code (fixed and re-checked here).
  const AGENT_TARGET = { quote_in_document: "finder", due_date_math: "finder", summary_length: "preparer", email_safe_wording: "preparer" };

  // ---------- input coercion: Sim gives table rows as {id, data} and json columns as strings ----------
  function parse(x) {
    if (typeof x !== "string") return x;
    const s = x.trim();
    if (s.startsWith("{") || s.startsWith("[")) {
      try { return JSON.parse(s); } catch (e) { return x; }
    }
    return x;
  }
  function rows(x) {
    x = parse(x);
    if (x == null || x === "") return [];
    if (!Array.isArray(x)) x = Array.isArray(x.rows) ? x.rows : [x];
    return x.map((r) => (r && typeof r === "object" && r.data && typeof r.data === "object" && !Array.isArray(r.data) ? r.data : r));
  }
  function list(x) {
    x = parse(x);
    if (x == null || x === "") return [];
    return Array.isArray(x) ? x : [x];
  }
  const bool = (x) => x === true || x === "true" || x === 1 || x === "1";
  const words = (s) => (String(s || "").trim() ? String(s).trim().split(/\s+/).length : 0);
  const now = () => new Date().toISOString();
  const short = (s, n) => {
    s = String(s || "").replace(/\s+/g, " ").trim();
    n = n || 90;
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
  };
  function log(step, detail, doc_id) {
    const e = { at: now(), step, detail };
    if (doc_id) e.doc_id = doc_id;
    return e;
  }

  // ---------- document sections (same splitting as dashboard/src/lib/data.ts) ----------
  function splitSections(text) {
    text = String(text || "");
    const marks = [{ name: "HEADER", start: 0 }];
    const re = /^([A-Z][A-Z /&-]{2,}):/gm;
    let m;
    while ((m = re.exec(text)) !== null) marks.push({ name: m[1].trim(), start: m.index });
    return marks.map((mk, i) => ({ name: mk.name, start: mk.start, end: i + 1 < marks.length ? marks[i + 1].start : text.length }));
  }
  function sectionAt(secs, at) {
    for (let i = secs.length - 1; i >= 0; i--) if (at >= secs[i].start) return secs[i];
    return secs[0];
  }

  // ---------- quotes: exact first, then spacing/punctuation-normalized and snapped to the source ----------
  function normWithMap(text) {
    let out = "";
    const map = [];
    let prevSpace = false;
    for (let i = 0; i < text.length; i++) {
      let ch = text[i];
      if (/\s/.test(ch)) {
        if (prevSpace) continue;
        ch = " ";
        prevSpace = true;
      } else prevSpace = false;
      if (ch === "‘" || ch === "’") ch = "'";
      else if (ch === "“" || ch === "”") ch = '"';
      else if (ch === "–" || ch === "—") ch = "-";
      out += ch;
      map.push(i);
    }
    return { out, map };
  }
  function locateQuote(text, quote) {
    text = String(text || "");
    quote = String(quote || "").trim();
    if (!quote) return null;
    const at = text.indexOf(quote);
    if (at >= 0) return { start: at, end: at + quote.length, exact: true };
    const T = normWithMap(text);
    const Q = normWithMap(quote).out;
    const k = T.out.indexOf(Q);
    if (!Q || k < 0) return null;
    return { start: T.map[k], end: T.map[k + Q.length - 1] + 1, exact: false };
  }

  // ---------- intervals and calendar math ----------
  const NUMWORDS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, eighteen: 18, "twenty-four": 24 };
  const NUM = "(\\d{1,3}|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|eighteen|twenty-four)";
  const UNIT = "(day|week|month|year)s?";
  const toNum = (s) => (/^\d+$/.test(s) ? Number(s) : NUMWORDS[String(s).toLowerCase()]);
  function parseIntervals(text) {
    let t = String(text || "");
    const found = [];
    const patterns = [
      [new RegExp("\\bwithin\\s+(?:the\\s+next\\s+)?" + NUM + "[\\s-]*" + UNIT + "\\b", "gi"), (m) => [0, toNum(m[1]), m[2]]],
      [new RegExp("\\bbetween\\s+" + NUM + "\\s+and\\s+" + NUM + "[\\s-]*" + UNIT + "\\b", "gi"), (m) => [toNum(m[1]), toNum(m[2]), m[3]]],
      [new RegExp("\\b" + NUM + "\\s*(?:-|\\u2013|\\u2014|to)\\s*" + NUM + "[\\s-]*" + UNIT + "\\b", "gi"), (m) => [toNum(m[1]), toNum(m[2]), m[3]]],
      [new RegExp("\\b" + NUM + "[\\s-]*" + UNIT + "\\b", "gi"), (m) => [toNum(m[1]), toNum(m[1]), m[2]]],
    ];
    for (const [re, get] of patterns) {
      let m;
      while ((m = re.exec(t)) !== null) {
        const [from, to, unit] = get(m);
        if (from != null && to != null && to >= from) found.push({ from, to, unit: unit.toLowerCase() + "s", at: m.index, text: m[0] });
        t = t.slice(0, m.index) + " ".repeat(m[0].length) + t.slice(m.index + m[0].length);
        re.lastIndex = m.index + m[0].length;
      }
    }
    return found.sort((a, b) => a.at - b.at);
  }
  const sameIv = (a, b) => Boolean(a && b && a.from === b.from && a.to === b.to && a.unit === b.unit);
  function distinctIvs(ivs) {
    const out = [];
    for (const iv of ivs) if (!out.some((o) => sameIv(o, iv))) out.push(iv);
    return out;
  }
  function parseInterval(text) {
    const d = distinctIvs(parseIntervals(text));
    if (d.length === 1) return { interval: d[0] };
    return d.length === 0 ? { none: true } : { ambiguous: d };
  }
  // Other sentences in the document that give a different interval for the same test (a planted
  // contradiction, e.g. "recheck A1c in 6 weeks" in FINDINGS vs "repeat A1c in 3 months" in RECOMMENDATIONS).
  function conflictingIntervals(text, secs, loc, action, reportIv) {
    if (!reportIv || !loc) return [];
    const itemTok = tokens(action);
    if (!itemTok.size) return [];
    const out = [];
    let idx = 0;
    for (const chunk of text.split(/(?<=[.!?])\s+|\n/)) {
      const start = text.indexOf(chunk, idx);
      if (start < 0 || !chunk.trim()) continue;
      idx = start + chunk.length;
      if (start < loc.end && loc.start < idx) continue; // the quote itself
      const secName = sectionAt(secs, start).name;
      if (secName === "HEADER" || secName === "CLINICAL HISTORY" || secName === "COMPARISON" || secName === "TECHNIQUE") continue;
      // only sentences that ask for a future step; "noticed 3 weeks ago" or "pain for 2 months" is history
      if (!/\b(repeat|recheck|re-check|follow[- ]?up|recommend\w*|plan\w*|should|suggest\w*|advis\w*|schedul\w*|return|due)\b/i.test(chunk)) continue;
      if (/\b(ago|since|for the past|history of)\b/i.test(chunk)) continue;
      const ivs = distinctIvs(parseIntervals(chunk));
      if (!ivs.length) continue;
      const st = tokens(chunk);
      let overlap = 0;
      for (const t of itemTok) if (st.has(t)) overlap++;
      if (overlap < Math.min(2, itemTok.size)) continue;
      for (const iv of ivs) if (!sameIv(iv, reportIv)) out.push({ iv, section: secName, at: start });
    }
    return out;
  }
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  // Calendar months, clamped to the last day of the target month (Aug 31 + 6 months = Feb 28/29).
  function addInterval(date, n, unit) {
    const [y, m, d] = String(date).slice(0, 10).split("-").map(Number);
    unit = String(unit);
    if (unit.startsWith("day") || unit.startsWith("week")) return ymd(new Date(Date.UTC(y, m - 1, d + n * (unit.startsWith("week") ? 7 : 1))));
    const total = m - 1 + n * (unit.startsWith("year") ? 12 : 1);
    const ty = y + Math.floor(total / 12);
    const tm = ((total % 12) + 12) % 12;
    const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
    return ymd(new Date(Date.UTC(ty, tm, Math.min(d, last))));
  }
  function windowOf(date, iv) {
    return { due_from: iv.from === 0 ? String(date).slice(0, 10) : addInterval(date, iv.from, iv.unit), due_to: addInterval(date, iv.to, iv.unit) };
  }
  function spanOf(iv) {
    const unit = iv.from === iv.to && iv.to === 1 ? iv.unit.replace(/s$/, "") : iv.unit;
    return iv.from === iv.to ? iv.to + " " + unit : iv.from + " to " + iv.to + " " + unit;
  }
  const ivLabel = (iv) => (iv.from === iv.to ? spanOf(iv) : iv.from === 0 ? "within " + iv.to + " " + (iv.to === 1 ? iv.unit.replace(/s$/, "") : iv.unit) : iv.from + "-" + iv.to + " " + iv.unit);
  const resOf = (w) => (w.due_from === w.due_to ? w.due_from : w.due_from + " to " + w.due_to);
  const dueDetail = (id, date, iv, w) => id + ": " + date + " + " + spanOf(iv) + " = " + resOf(w);

  // ---------- existing orders (patient-scoped; a same-day completed order is the index study) ----------
  const STOP = new Set(["repeat", "follow", "up", "followup", "with", "without", "contrast", "the", "of", "for", "in", "on", "and", "or", "to", "new", "booked", "ordered", "by", "visit", "clinic", "limited", "views", "view", "study", "exam", "test", "recheck", "dedicated", "outpatient", "routine", "evaluation", "consider", "recommended"]);
  const SYN = { us: "ultrasound", sonogram: "ultrasound", sonography: "ultrasound", echo: "echocardiogram", hba1c: "a1c", mr: "mri", radiograph: "xray", radiographs: "xray", cxr: "xray" };
  function tokens(s) {
    s = String(s || "").toLowerCase().replace(/;.*$/, "").replace(/\(ordered by[^)]*\)/g, "").replace(/x-ray/g, "xray");
    const out = new Set();
    for (let w of s.split(/[^a-z0-9]+/)) {
      if (!w || /^\d+$/.test(w)) continue;
      if (SYN[w]) w = SYN[w];
      if (w.length < 2 || STOP.has(w)) continue;
      out.add(w);
    }
    return out;
  }
  const bookedFor = (o) => (String(o.description || "").match(/booked for (\d{4}-\d{2}-\d{2})/) || [])[1] || null;
  const isScheduledWindowRule = (r) => /(scheduled|booked)/i.test(r.rule + " " + r.applies_when) && /window/i.test(r.rule + " " + r.applies_when);
  function lookupOrder(item, doc, orders, win, activeRules) {
    const itemTok = tokens(item.action + " " + (item.order_hint || ""));
    let best = null;
    for (const o of orders) {
      if (o.patient_id !== doc.patient_id) continue; // never match another patient's order
      const ot = tokens(o.description);
      let overlap = 0;
      for (const t of itemTok) if (ot.has(t)) overlap++;
      const typeMatch = o.order_type === item.action_type;
      if (overlap < 1 || (overlap < 2 && !typeMatch)) continue;
      const score = overlap * 10 + (typeMatch ? 5 : 0);
      if (!best || score > best.score || (score === best.score && o.ordered_date > best.o.ordered_date)) best = { o, score, overlap };
    }
    const none = { order: null, rule: null, detail: "No " + item.action_type + " order for " + doc.patient_id + " on or after " + doc.doc_date };
    if (!best) return none;
    const o = best.o;
    const desc = String(o.description || "").replace(/;.*$/, "");
    const after = o.status === "scheduled" ? o.ordered_date >= doc.doc_date : o.ordered_date > doc.doc_date;
    if (after) return { order: o, rule: null, detail: "Found " + o.order_id + " (" + desc + ", ordered " + o.ordered_date + "); marked already ordered" };
    if (o.status !== "scheduled" || best.overlap < 2) return none; // old history or the index study itself
    const booked = bookedFor(o);
    const rule = activeRules.find(isScheduledWindowRule);
    if (rule && booked && win && booked >= win.due_from && booked <= win.due_to) {
      return { order: o, rule, detail: "Found " + o.order_id + " (" + desc + ") scheduled inside the due window although ordered " + o.ordered_date + "; marked already ordered per " + rule.rule_id };
    }
    if (rule && booked && !win) return { order: null, rule: null, detail: "Found " + o.order_id + " (" + desc + "; booked for " + booked + "); cannot match without a single due window" };
    return { order: null, rule: null, detail: "Found " + o.order_id + " ordered " + o.ordered_date + ", before the report date; not counted as a match" };
  }

  // ---------- Finder + Auditor merge ----------
  function mergeFindings(input) {
    const doc = rows(input.doc)[0] || {};
    const text = String(doc.text || "");
    const pick = (x) => {
      x = parse(x);
      return list(x && !Array.isArray(x) && (x.items || x.recommendations) ? x.items || x.recommendations : x);
    };
    const finder = pick(input.finder);
    const auditor = pick(input.auditor);
    const merged = [];
    const keyOf = (it) => {
      const loc = locateQuote(text, it.quote);
      return loc ? { start: loc.start, end: loc.end } : null;
    };
    const overlaps = (a, b) => a && b && a.start < b.end && b.start < a.end;
    const normQ = (q) => normWithMap(String(q || "").trim().toLowerCase()).out;
    for (const [src, items] of [["finder", finder], ["auditor", auditor]]) {
      for (const raw of items) {
        if (!raw || !raw.quote) continue;
        const span = keyOf(raw);
        const same = merged.find((m) => (span && m._span ? overlaps(span, m._span) : normQ(m.quote) === normQ(raw.quote)));
        if (same) {
          if (src === "auditor" && same.found_by === "finder") same.found_by = "both";
          for (const k of Object.keys(raw)) if (same[k] == null || same[k] === "") same[k] = raw[k];
          continue;
        }
        merged.push(Object.assign({}, raw, { found_by: src, _span: span }));
      }
    }
    merged.sort((a, b) => (a._span ? a._span.start : Infinity) - (b._span ? b._span.start : Infinity));
    const items = merged.map((m, i) => {
      const out = Object.assign({}, m, { id: "A" + (i + 1) });
      delete out._span;
      return out;
    });
    const secs = splitSections(text);
    const where = (it) => {
      const loc = locateQuote(text, it.quote);
      return loc ? sectionAt(secs, loc.start).name : "?";
    };
    const fromFinder = items.filter((x) => x.found_by !== "auditor");
    const logs = [log("find", fromFinder.length ? "Finder: " + fromFinder.length + " follow-up" + (fromFinder.length > 1 ? "s" : "") + " (" + fromFinder.map((x) => x.id + " in " + where(x)).join(", ") + ")" : "Finder: no follow-up language", doc.doc_id)];
    for (const x of items.filter((y) => y.found_by === "auditor")) logs.push(log("audit", "Auditor re-read in full and added " + x.id + " in " + where(x) + ", missed by Finder", doc.doc_id));
    return { doc_id: doc.doc_id, items, has_followups: items.length > 0, counts: { finder: finder.length, auditor: auditor.length, merged: items.length, auditor_only: items.length - fromFinder.length }, log: logs };
  }

  // ---------- one card's checks (attempt 1, or attempt 2 after the agents repaired their output) ----------
  function runChecks(ctx) {
    const { doc, patient, orders, activeRules, allRules, rulesLoaded, card } = ctx;
    const text = String(doc.text || "");
    const secs = splitSections(text);
    const checks = [];
    const fixes = []; // code repairs: attempt-1 fail plus an immediate attempt-2 re-check
    const add = (name, pass, detail, key) => checks.push({ name, pass, detail, key: key || name });
    let items = list(ctx.items).map((x) => Object.assign({}, x));
    // stable ids in document order when the agent did not number them
    if (items.some((x) => !x.id)) items.forEach((x, i) => (x.id = x.id || "A" + (i + 1)));
    const multi = items.length > 1;

    // rules the agent says it applied: must exist, be active, and fit the patient
    const ruleById = {};
    for (const r of allRules) ruleById[r.rule_id] = r;
    const applied = [];
    const ruleProblems = [];
    for (const ra of list(card.rules_applied)) {
      const r = ruleById[ra.rule_id];
      if (!r) ruleProblems.push(ra.rule_id + " does not exist");
      else if (!bool(r.active)) ruleProblems.push(ra.rule_id + " is not active");
      else if (/smoker/i.test(r.rule + " " + r.applies_when) && !bool(patient.smoker)) ruleProblems.push(ra.rule_id + " is for current smokers; " + patient.patient_id + " is not marked as a smoker");
      else applied.push({ rule_id: ra.rule_id, effect: String(ra.effect || "") });
    }
    const targets = (rid, id) => applied.some((a) => a.rule_id === rid && (!multi || a.effect.startsWith(id + ":")));

    for (const it of items) {
      // quote
      const loc = locateQuote(text, it.quote);
      it.verified = false;
      if (!loc) {
        add("quote_in_document", false, it.id + " quote not found word for word in " + doc.doc_id + ': "' + short(it.quote, 80) + '"', "quote:" + it.id);
        it.section = it.section || "?";
        it.in_impression = false;
        it._quoteOk = false;
      } else {
        const sec = sectionAt(secs, loc.start);
        if (loc.end > sec.end) {
          add("quote_in_document", false, it.id + " quote spans two sections (" + sec.name + " and the next)", "quote:" + it.id);
          it._quoteOk = false;
        } else {
          add("quote_in_document", true, loc.exact ? it.id + " quote found word for word in " + sec.name : it.id + " quote found in " + sec.name + " after normalizing spacing; replaced with the exact source text", "quote:" + it.id);
          it._quoteOk = true;
        }
        it.quote = text.slice(loc.start, loc.end);
        it.section = sec.name;
        it.in_impression = SUMMARY_SECTIONS.indexOf(sec.name) >= 0;
      }

      // due dates: report interval, or an interval stated in an active rule applied to this item
      const q = parseInterval(it.quote);
      const reportIv = q.interval || null;
      const candidates = [];
      if (reportIv) candidates.push({ iv: reportIv, source: "report" });
      for (const a of applied) {
        if (!targets(a.rule_id, it.id)) continue;
        const r = ruleById[a.rule_id];
        for (const iv of distinctIvs(parseIntervals(r.rule))) if (!sameIv(iv, reportIv)) candidates.push({ iv, source: a.rule_id });
      }
      const given = it.due_from && it.due_to ? { due_from: String(it.due_from).slice(0, 10), due_to: String(it.due_to).slice(0, 10) } : null;
      let chosen = given ? candidates.find((c) => { const w = windowOf(doc.doc_date, c.iv); return w.due_from === given.due_from && w.due_to === given.due_to; }) : null;
      if (!chosen && candidates.length) chosen = candidates.find((c) => c.source !== "report") || candidates[0];
      // a report interval only counts if the rest of the document does not contradict it
      const conflicts = chosen && chosen.source === "report" ? conflictingIntervals(text, secs, loc, it.action, reportIv) : [];
      if (conflicts.length) chosen = null;
      it._iv = chosen || null;
      it._reportIv = reportIv;
      if (!chosen) {
        let why;
        if (conflicts.length) {
          const all = conflicts.concat([{ iv: reportIv, section: it.section, at: loc ? loc.start : Infinity }]).sort((a, b) => a.at - b.at);
          why = "report gives " + (all.length === 2 ? "two" : all.length) + " intervals (" + all.map((c) => ivLabel(c.iv) + " in " + c.section).join(", ") + ")";
        } else why = (q.ambiguous ? "the quote gives more than one interval (" + q.ambiguous.map(ivLabel).join(", ") + ")" : "no interval stated in the quote") + "; due date needs the doctor";
        add("due_date_math", false, it.id + ": " + why, "due:" + it.id);
        it.due_from = null;
        it.due_to = null;
        it._dueOk = false;
      } else {
        const w = windowOf(doc.doc_date, chosen.iv);
        const ok = dueDetail(it.id, doc.doc_date, chosen.iv, w);
        if (given && (given.due_from !== w.due_from || given.due_to !== w.due_to)) {
          fixes.push({ name: "due_date_math", key: "due:" + it.id, fail: it.id + ": " + doc.doc_date + " + " + spanOf(chosen.iv) + " gave " + resOf(given) + "; recomputed value is " + resOf(w), pass: ok, repair: "Recomputed due dates in code" });
        } else add("due_date_math", true, ok, "due:" + it.id);
        it.due_from = w.due_from;
        it.due_to = w.due_to;
        it._dueOk = true;
      }
    }

    // existing orders (after due dates: the scheduled-in-window rule needs the window)
    const codeRules = [];
    for (const it of items) {
      const win = it.due_from ? { due_from: it.due_from, due_to: it.due_to } : null;
      const res = lookupOrder(it, doc, orders, win, activeRules);
      const prefix = multi ? it.id + ": " : "";
      const claimed = it.existing_order_id || null;
      const found = res.order ? res.order.order_id : null;
      if (claimed && claimed !== found) {
        fixes.push({ name: "existing_order_lookup", key: "order:" + it.id, fail: it.id + ": agent named " + claimed + ", which is not a matching order for " + doc.patient_id, pass: prefix + res.detail, repair: "Replaced the order match with the code lookup" });
      } else add("existing_order_lookup", true, prefix + res.detail, "order:" + it.id);
      it.existing_order_id = found;
      it.already_done = Boolean(found);
      it._order = res.order;
      if (res.rule && !applied.some((a) => a.rule_id === res.rule.rule_id && a.effect.startsWith(it.id + ":"))) {
        codeRules.push({ rule_id: res.rule.rule_id, effect: it.id + ": the same test is already scheduled inside the due window; no new order drafted" });
      }
    }
    const rulesApplied = applied.concat(codeRules);

    // card text
    const name = String(patient.name || "");
    const sumWords = words(card.summary);
    if (!card.summary) add("summary_length", false, "No summary written", "summary");
    else if (sumWords > SUMMARY_MAX_WORDS) add("summary_length", false, sumWords + " words (limit " + SUMMARY_MAX_WORDS + ")", "summary");
    else if (name && card.summary.indexOf(name) < 0) add("summary_length", false, "Summary does not name the patient (" + name + ")", "summary");
    else add("summary_length", true, sumWords + " words (limit " + SUMMARY_MAX_WORDS + ")", "summary");
    const body = String(card.email_body || "");
    const alarm = body.match(ALARMING);
    if (!body) add("email_safe_wording", false, "No patient email written", "email");
    else if (alarm) add("email_safe_wording", false, 'Email used the word "' + alarm[0] + '"', "email");
    else if (body.indexOf(PHONE) < 0) add("email_safe_wording", false, "Email lacks the clinic phone " + PHONE, "email");
    else add("email_safe_wording", true, "Plain wording, no alarming terms, clinic phone included", "email");

    // rule references
    if (ruleProblems.length) {
      fixes.push({ name: "rule_ids_exist", key: "rules", fail: ruleProblems.join("; "), pass: rulesApplied.length ? Array.from(new Set(rulesApplied.map((x) => x.rule_id))).join(", ") + " found and active; invalid references dropped" : "Invalid rule references dropped; no rules applied", repair: "Dropped rule references that do not exist, are inactive or do not fit the patient" });
    } else if (rulesApplied.length) add("rule_ids_exist", true, Array.from(new Set(rulesApplied.map((x) => x.rule_id))).join(", ") + " found and active", "rules");

    // timing changes must come from an applied rule (the report's own interval otherwise)
    if (rulesLoaded && items.some((x) => x._iv)) {
      const changed = items.find((x) => x._iv && x._iv.source !== "report");
      add("timing_change_has_rule", true, changed
        ? changed._reportIv ? "Report says " + ivLabel(changed._reportIv) + "; " + ivLabel(changed._iv.iv) + " set by " + changed._iv.source : "No interval in report; " + ivLabel(changed._iv.iv) + " set by " + changed._iv.source
        : "Timing unchanged from the report; no rule needed", "timing");
    }

    for (const it of items) it.verified = Boolean(it._quoteOk && it._dueOk);
    return { items, checks, fixes, rulesApplied };
  }

  function cleanItem(it, doc) {
    const notes = [];
    if (it._quoteOk) notes.push("Quote found word for word in " + it.section + ".");
    else notes.push("Quote not verified in the document.");
    if (it._quoteOk) notes.push(it.in_impression ? "Stated in " + it.section + "." : "Not in " + (SUMMARY_NAME[doc.doc_type] || "the summary") + ".");
    notes.push(it._order ? "Matches " + it._order.order_id + " (" + it._order.description + ")." : "No matching order.");
    if (it._iv && it._iv.source !== "report") notes.push((it._reportIv ? "Report says " + ivLabel(it._reportIv) + "; " : "") + it._iv.source + " applied.");
    if (it.notes && !/^Quote /.test(it.notes)) notes.push(String(it.notes));
    return {
      id: it.id,
      quote: String(it.quote || ""),
      section: it.section,
      in_impression: Boolean(it.in_impression),
      action_type: ["imaging", "lab", "biopsy", "referral", "medication", "other"].indexOf(it.action_type) >= 0 ? it.action_type : "other",
      action: String(it.action || ""),
      due_from: it.due_from || null,
      due_to: it.due_to || null,
      urgency: URG[it.urgency] !== undefined ? it.urgency : "routine",
      already_done: Boolean(it.already_done),
      existing_order_id: it.existing_order_id || null,
      found_by: ["finder", "auditor", "both"].indexOf(it.found_by) >= 0 ? it.found_by : "finder",
      verified: Boolean(it.verified),
      notes: notes.join(" "),
    };
  }

  const keyOfCheck = (c) => c.key || c.name;
  const strip = (c, attempt) => ({ name: c.name, pass: Boolean(c.pass), detail: c.detail, attempt });

  // Main entry. Attempt 1: pass the agents' output. If `repairs` comes back non-empty, ask the named
  // agent to fix it (feed it the details), then call again with attempt 2 and `first` = the attempt-1 result.
  function checkCard(input) {
    const first = parse(input.first) || null;
    const attempt = first ? 2 : Number(input.attempt) === 2 ? 2 : 1;
    const doc = rows(input.doc)[0] || {};
    const patient = rows(input.patient)[0] || {};
    const orders = rows(input.orders);
    const allRules = rows(input.rules);
    const activeRules = allRules.filter((r) => bool(r.active));
    const rulesLoaded = input.rules_loaded === undefined ? activeRules.length > 0 : Number(input.rules_loaded) > 0 || input.rules_loaded === true;
    const card = parse(input.card) || {};
    // items come from the Finder/Auditor merge; if the Preparer also returned items, its timing, urgency and
    // action wording win (matched by id), while quote and found_by stay from the merge
    let baseItems = list(input.items !== undefined ? input.items : card.items).map((x) => Object.assign({}, x));
    if (input.items !== undefined && card.items) {
      const prep = list(card.items);
      for (const it of baseItems) {
        const p = prep.find((x) => x && x.id === it.id);
        if (!p) continue;
        for (const k of ["action", "action_type", "urgency", "due_from", "due_to", "existing_order_id"]) if (p[k] !== undefined && p[k] !== "") it[k] = p[k];
      }
    }
    const res = runChecks({ doc, patient, orders, activeRules, allRules, rulesLoaded, card, items: baseItems });
    const logs = [];

    let checks;
    if (attempt === 1) {
      checks = [];
      for (const c of res.checks) checks.push(Object.assign(strip(c, 1), { key: keyOfCheck(c) }));
      for (const f of res.fixes) {
        checks.push({ name: f.name, pass: false, detail: f.fail, attempt: 1, key: f.key });
        checks.push({ name: f.name, pass: true, detail: f.pass, attempt: 2, key: f.key });
        logs.push(log("verify", "Check " + f.name + " failed: " + f.fail, doc.doc_id), log("repair", f.repair, doc.doc_id), log("verify", "Re-check " + f.name + ": passed", doc.doc_id));
      }
    } else {
      // keep attempt-1 history; add attempt-2 results for what failed and was sent back to an agent
      checks = list(first.checks_internal || first.checks).map((c) => Object.assign({}, c));
      const failedFirst = checks.filter((c) => c.attempt === 1 && !c.pass && !checks.some((d) => d.attempt === 2 && keyOfCheck(d) === keyOfCheck(c)));
      const now2 = res.checks.concat(res.fixes.map((f) => ({ name: f.name, pass: true, detail: f.pass, key: f.key })));
      for (const f of failedFirst) {
        const again = now2.find((c) => keyOfCheck(c) === keyOfCheck(f)) || now2.find((c) => c.name === f.name);
        const detail = again ? (again.pass ? (f.name === "summary_length" ? words(card.summary) + " words after rewrite (limit " + SUMMARY_MAX_WORDS + ")" : again.detail) : f.name === "due_date_math" ? keyOfCheck(f).replace("due:", "") + ": re-read the document; still no single interval. Left for the doctor" : again.detail) : f.name + ": not re-checked";
        checks.push({ name: f.name, pass: Boolean(again && again.pass), detail, attempt: 2, key: keyOfCheck(f) });
        logs.push(log("verify", "Re-check " + f.name + ": " + (again && again.pass ? "passed" : "failed again; card set to needs review"), doc.doc_id));
      }
      // a check that passed before but fails after the repair is a regression: record it as attempt 2
      for (const c of res.checks) {
        if (c.pass) continue;
        if (checks.some((d) => keyOfCheck(d) === keyOfCheck(c) && d.attempt === 2)) continue;
        checks.push({ name: c.name, pass: false, detail: c.detail, attempt: 2, key: keyOfCheck(c) });
        logs.push(log("verify", "Re-check " + c.name + " failed after repair: " + c.detail, doc.doc_id));
      }
      for (const f of res.fixes) {
        if (checks.some((d) => keyOfCheck(d) === f.key)) continue;
        checks.push({ name: f.name, pass: false, detail: f.fail, attempt: 1, key: f.key }, { name: f.name, pass: true, detail: f.pass, attempt: 2, key: f.key });
      }
    }

    const repairs = attempt === 1
      ? checks.filter((c) => c.attempt === 1 && !c.pass && AGENT_TARGET[c.name] && !checks.some((d) => d.attempt === 2 && keyOfCheck(d) === keyOfCheck(c))).map((c) => ({ check: c.name, agent: AGENT_TARGET[c.name], item_id: /^(quote|due):/.test(keyOfCheck(c)) ? keyOfCheck(c).split(":")[1] : null, detail: c.detail }))
      : [];
    if (attempt === 1) for (const r of repairs) logs.push(log("verify", "Check " + r.check + " failed: " + r.detail, doc.doc_id));

    const items = res.items.map((it) => cleanItem(it, doc));
    const ordered = checks.slice().sort((a, b) => (a.attempt === b.attempt || keyOfCheck(a) !== keyOfCheck(b) ? CHECK_ORDER.indexOf(a.name) - CHECK_ORDER.indexOf(b.name) : a.attempt - b.attempt));
    const final = attempt === 2 || repairs.length === 0;
    const out = {
      attempt,
      doc_id: doc.doc_id,
      final,
      needs_agent_repair: !final,
      repairs,
      repair_prompt: repairs.length ? "Your output failed these checks. Fix only these and return the same structured output:\n" + repairs.map((r) => "- " + r.check + (r.item_id ? " (" + r.item_id + ")" : "") + ": " + r.detail).join("\n") : "",
      items,
      rules_applied: res.rulesApplied,
      checks: ordered.map((c) => strip(c, c.attempt)),
      checks_internal: ordered,
      log: logs,
    };
    if (final) out.card_row = buildCardRow({ input, doc, patient, card, items, checks: out.checks, rules_applied: res.rulesApplied });
    if (final) out.log.push(log("prepare", "Card " + out.card_row.card_id + " ready (" + out.card_row.urgency + "; " + items.length + " item" + (items.length === 1 ? "" : "s") + "; " + (out.card_row.status === "needs_review" ? "needs review" : out.card_row.status === "already_done" ? "already ordered" : out.checks.filter((c) => c.pass && !out.checks.some((d) => d.name === c.name && d.attempt > c.attempt)).length + " checks passed") + ")", doc.doc_id));
    return out;
  }

  function cardStatus(items, checks) {
    if (checks.some((c) => c.attempt === 2 && !c.pass)) return "needs_review";
    if (items.length && items.every((x) => x.already_done)) return "already_done";
    return "waiting";
  }

  function buildCardRow(a) {
    const { input, doc, patient, card, items, checks, rules_applied } = a;
    const status = cardStatus(items, checks);
    const urgency = items.reduce((u, x) => (URG[x.urgency] > URG[u] ? x.urgency : u), "routine");
    const first = String(patient.name || "").split(" ")[0] || "there";
    let order_draft = String(card.order_draft || "");
    let booking = String(card.booking || "");
    let email_subject = String(card.email_subject || "");
    let email_body = String(card.email_body || "");
    if (status === "already_done") {
      order_draft = "No new order. Covered by " + items.map((x) => x.existing_order_id).join("; ") + ".";
      booking = items.map((x) => "Already booked: " + x.existing_order_id).join("; ");
    }
    if (!order_draft) order_draft = items.map((x) => x.action + ". " + (x.due_from ? "Due " + (x.due_from === x.due_to ? x.due_from : x.due_from + " to " + x.due_to) : "Due date: doctor to set") + ". Ordering: " + (patient.pcp || "doctor") + ".").join("\n");
    if (!booking) booking = items.map((x) => (x.due_from ? x.action + ", first available between " + x.due_from + " and " + x.due_to : x.action + ", date to be set by the doctor")).join("; ");
    if (!email_body) {
      email_subject = email_subject || "A next step after your recent test";
      email_body = "Hello " + first + ",\n\nYour doctor reviewed your recent test and would like you to have a follow-up. We will call you to set this up. If you have questions, please call the clinic at " + PHONE + ".\n\nThank you,\nYour care team";
    }
    const caseKey = String(doc.case_id || input.case_id || "case-X").replace(/^case-/, "");
    const docNum = String(doc.doc_id || "").split("-").pop();
    return {
      card_id: input.card_id || "C-" + caseKey + "-" + docNum,
      run_id: String(input.run_id || ""),
      case_id: doc.case_id || input.case_id || "",
      doc_id: doc.doc_id,
      patient_id: doc.patient_id,
      patient_label: patient.name ? patient.name + ", " + patient.age : String(doc.patient_id || ""),
      urgency,
      summary: String(card.summary || ""),
      items,
      order_draft,
      email_subject,
      email_body,
      booking,
      checks,
      rules_applied,
      status,
      doctor_note: "",
      created_at: input.created_at || now(),
      labels: [],
    };
  }

  // ---------- the agent workflow's two check steps (workflows/frontpage-agent) ----------
  const ITEM_CHECKS = ["quote_in_document", "due_date_math", "existing_order_lookup"];
  const withActive = (rs) => rows(rs).map((r) => Object.assign({ active: true }, r));
  const lastFails = (checks) => {
    const last = {};
    for (const c of checks) {
      const k = keyOfCheck(c);
      if (!last[k] || c.attempt >= last[k].attempt) last[k] = c;
    }
    return Object.keys(last).some((k) => !last[k].pass);
  };
  const sortChecks = (cs) => cs.slice().sort((a, b) => CHECK_ORDER.indexOf(a.name) - CHECK_ORDER.indexOf(b.name) || (keyOfCheck(a) === keyOfCheck(b) ? a.attempt - b.attempt : 0));

  // Before the Preparer: merge the Finder and the Second read, drop any follow-up whose wording is not in the
  // report (kept as a failed check), compute due dates from the report, and look up existing orders.
  function checkItems(input) {
    const doc = rows(input.doc)[0] || {};
    const patient = rows(input.patient)[0] || {};
    const orders = rows(input.orders);
    const allRules = withActive(input.rules);
    const activeRules = allRules.filter((r) => bool(r.active));
    const text = String(doc.text || "");
    const secs = splitSections(text);
    const readLog = log("read", "Read " + (doc.title || doc.doc_id) + " in full: " + text.length + " characters, " + (secs.length - 1) + " sections", doc.doc_id);
    const merged = mergeFindings({ doc, finder: input.finder, auditor: input.auditor });
    const dropped = [];
    const keep = [];
    for (const it of merged.items) {
      const loc = locateQuote(text, it.quote);
      if (!loc || loc.end > sectionAt(secs, loc.start).end) dropped.push(it);
      else keep.push(it);
    }
    keep.forEach((it, i) => (it.id = "A" + (i + 1)));
    // model day counts are ignored on purpose: dates come from the interval written in the report
    for (const it of keep) {
      delete it.due_from;
      delete it.due_to;
    }
    const res = runChecks({ doc, patient, orders, activeRules, allRules, rulesLoaded: false, card: {}, items: keep });
    const checks = [];
    const logs = [readLog].concat(merged.log);
    dropped.forEach((it, i) => {
      const detail = 'Dropped a follow-up whose wording is not in the report: "' + short(it.quote, 80) + '"';
      checks.push({ name: "quote_in_document", pass: false, detail, attempt: 1, key: "dropped:" + (i + 1) });
      logs.push(log("verify", "Check quote_in_document failed: " + detail, doc.doc_id));
    });
    for (const c of res.checks) if (ITEM_CHECKS.indexOf(c.name) >= 0) checks.push({ name: c.name, pass: c.pass, detail: c.detail, attempt: 1, key: keyOfCheck(c) });
    for (const f of res.fixes) {
      if (ITEM_CHECKS.indexOf(f.name) < 0) continue;
      checks.push({ name: f.name, pass: false, detail: f.fail, attempt: 1, key: f.key }, { name: f.name, pass: true, detail: f.pass, attempt: 2, key: f.key });
      logs.push(log("verify", "Check " + f.name + " failed: " + f.fail, doc.doc_id), log("repair", f.repair, doc.doc_id), log("verify", "Re-check " + f.name + ": passed", doc.doc_id));
    }
    for (const c of res.checks) if (c.name === "due_date_math" && !c.pass) logs.push(log("verify", "Check due_date_math failed: " + c.detail, doc.doc_id));
    const items = res.items.map((it) => cleanItem(it, doc));
    const sorted = sortChecks(checks);
    return {
      hasItems: items.length > 0,
      items,
      checks: sorted.map((c) => strip(c, c.attempt)),
      checks_internal: sorted,
      urgency: items.reduce((u, x) => (URG[x.urgency] > URG[u] ? x.urgency : u), "routine"),
      buried: items.filter((x) => !x.in_impression).length,
      byAuditorOnly: items.filter((x) => x.found_by === "auditor").length,
      rejected: dropped.length,
      allDone: items.length > 0 && items.every((x) => x.already_done),
      log: logs,
    };
  }

  // After the Preparer: check the card text and the lessons it applied, let a valid lesson set the timing of
  // the item it targets, and shape the fp_cards row. A failed check marks the card for the doctor's careful read.
  function finishCard(input) {
    const doc = rows(input.doc)[0] || {};
    const patient = rows(input.patient)[0] || {};
    const orders = rows(input.orders);
    const allRules = withActive(input.rules);
    const activeRules = allRules.filter((r) => bool(r.active));
    const prep = parse(input.card) || {};
    const chk = parse(input.checked) || {};
    const before = list(chk.items);
    // due dates cleared so an applied lesson's interval can win over the report's (see runChecks)
    const items0 = before.map((x) => Object.assign({}, x, { due_from: null, due_to: null, existing_order_id: null }));
    const res = runChecks({ doc, patient, orders, activeRules, allRules, rulesLoaded: activeRules.length > 0, card: prep, items: items0 });
    const changed = new Set();
    res.items.forEach((it, i) => {
      const b = before[i] || {};
      if (it.due_from !== (b.due_from || null) || it.due_to !== (b.due_to || null) || (it.existing_order_id || null) !== (b.existing_order_id || null)) changed.add(it.id);
    });
    const touched = (c) => /^(due|order):/.test(keyOfCheck(c)) && changed.has(keyOfCheck(c).split(":")[1]);
    const stage1 = list(chk.checks_internal || chk.checks).map((c) => Object.assign({ key: c.key || c.name + ":" + c.detail }, c));
    const checks = stage1.filter((c) => !touched(c));
    const logs = [];
    for (const c of res.checks) {
      if (ITEM_CHECKS.indexOf(c.name) >= 0 && !touched(c)) continue;
      checks.push({ name: c.name, pass: c.pass, detail: c.detail, attempt: 1, key: keyOfCheck(c) });
      if (!c.pass) logs.push(log("verify", "Check " + c.name + " failed: " + c.detail, doc.doc_id));
    }
    for (const f of res.fixes) {
      // a dropped lesson stays a failure: the Preparer's text may have been written with it
      checks.push({ name: f.name, pass: false, detail: f.fail, attempt: 1, key: f.key });
      logs.push(log("verify", "Check " + f.name + " failed: " + f.fail, doc.doc_id));
    }
    const items = res.items.map((it) => cleanItem(it, doc));
    const sorted = sortChecks(checks);
    const status = lastFails(sorted) ? "needs_review" : items.length && items.every((x) => x.already_done) ? "already_done" : "waiting";
    const row = {
      card_id: input.card_id || "C-" + String(doc.doc_id || "").split("-").pop(),
      run_id: String(input.run_id || ""),
      case_id: String(input.case_id || doc.case_id || ""),
      doc_id: doc.doc_id,
      patient_id: doc.patient_id,
      patient_label: patient.name ? patient.name + (patient.age ? ", " + patient.age : "") : String(doc.patient_id || ""),
      urgency: items.reduce((u, x) => (URG[x.urgency] > URG[u] ? x.urgency : u), "routine"),
      summary: String(prep.summary || "").trim(),
      items,
      order_draft: String(prep.order_draft || ""),
      email_subject: String(prep.email_subject || ""),
      email_body: String(prep.email_body || ""),
      booking: String(prep.booking || ""),
      checks: sorted.map((c) => strip(c, c.attempt)),
      rules_applied: res.rulesApplied,
      status,
      doctor_note: "",
      created_at: input.created_at || now(),
      labels: [],
    };
    if (status === "already_done") {
      row.order_draft = "No new order. Covered by " + items.map((x) => x.existing_order_id).join("; ") + ".";
      row.booking = items.map((x) => "Already booked: " + x.existing_order_id).join("; ");
    }
    logs.push(log("prepare", "Card " + row.card_id + " ready (" + row.urgency + "; " + items.length + " item" + (items.length === 1 ? "" : "s") + "; " + (status === "needs_review" ? "needs review" : status === "already_done" ? "already ordered" : "checks passed") + ")", doc.doc_id));
    return { row, log: logs };
  }

  // ---------- run start and run summary ----------
  function loadCase(input) {
    const caseId = input.case_id || "";
    const docs = rows(input.documents).filter((d) => !caseId || d.case_id === caseId).sort((a, b) => (a.doc_id < b.doc_id ? -1 : 1));
    const patients = {};
    for (const p of rows(input.patients)) patients[p.patient_id] = p;
    const orders = rows(input.orders);
    const rules = rows(input.rules).filter((r) => bool(r.active));
    const started = input.started_at || now();
    const run_id = input.run_id || "RUN-" + caseId.replace(/^case-/, "") + "-" + started.replace(/[-:TZ.]/g, "").slice(0, 14);
    const problems = [];
    const bundle = docs.map((d) => {
      const p = patients[d.patient_id] || null;
      if (!p) problems.push(d.doc_id + ": patient " + d.patient_id + " not found");
      if (p && String(d.text || "").indexOf("(" + p.patient_id + ")") < 0) problems.push(d.doc_id + ": header does not name " + p.patient_id);
      const secs = splitSections(d.text);
      return { doc: d, patient: p, orders: orders.filter((o) => o.patient_id === d.patient_id), sections: secs.map((s) => s.name), summary_section: SUMMARY_NAME[d.doc_type] || "IMPRESSION" };
    });
    const logs = [log("plan", "Loaded " + rules.length + " active rule" + (rules.length === 1 ? "" : "s") + (rules.length ? " (" + rules.map((r) => r.rule_id).join(", ") + ")" : "") + " and " + docs.length + " documents for " + caseId + "; plan: read each in full, Finder then Auditor, verify in code, check orders")];
    for (const b of bundle) logs.push(log("read", "Read " + b.doc.title + " in full: " + String(b.doc.text || "").length.toLocaleString("en-US") + " characters, " + (b.sections.length - 1) + " sections", b.doc.doc_id));
    return { run_id, case_id: caseId, started_at: started, docs_total: docs.length, docs: bundle, rules, rules_loaded: rules.length, rule_ids: rules.map((r) => r.rule_id), problems, run_row: { run_id, case_id: caseId, status: "running", started_at: started, finished_at: null, docs_total: docs.length, cards: 0, items_found: 0, caught_by_auditor: 0, quotes_rejected: 0, repaired: 0, already_done: 0, needs_review: 0, rules_loaded: rules.length, rules_applied: 0, log: logs }, log: logs };
  }

  function normalizeCard(c) {
    c = Object.assign({}, c);
    c.items = list(c.items);
    c.checks = list(c.checks);
    c.rules_applied = list(c.rules_applied);
    return c;
  }

  function runCounts(cards, docsTotal, rulesLoaded) {
    const items = cards.flatMap((c) => c.items);
    return {
      docs_total: docsTotal,
      cards: cards.length,
      items_found: items.length,
      caught_by_auditor: items.filter((x) => x.found_by === "auditor").length,
      quotes_rejected: cards.flatMap((c) => c.checks).filter((k) => k.name === "quote_in_document" && !k.pass).length,
      repaired: cards.filter((c) => c.checks.some((k) => k.attempt === 1 && !k.pass) && c.checks.filter((k) => k.attempt === 2).every((k) => k.pass)).length,
      already_done: cards.filter((c) => c.status === "already_done").length,
      needs_review: cards.filter((c) => c.status === "needs_review").length,
      rules_loaded: rulesLoaded,
      rules_applied: cards.reduce((s, c) => s + c.rules_applied.length, 0),
    };
  }

  // Walks whatever the workflow hands over (loop results nested in arrays, check results with card_row,
  // bare card rows) and pulls out card rows and log entries.
  function collect(x, out) {
    out = out || { cards: [], log: [] };
    x = parse(x);
    if (Array.isArray(x)) {
      for (const y of x) collect(y, out);
      return out;
    }
    if (!x || typeof x !== "object") return out;
    if (x.data && typeof x.data === "object" && x.data.card_id) x = x.data;
    if (x.step && x.at) {
      out.log.push(x);
      return out;
    }
    if (x.card_id && x.items !== undefined) {
      if (!out.cards.some((c) => c.card_id === x.card_id)) out.cards.push(x);
      return out;
    }
    if (x.card_row) collect(x.card_row, out);
    if (x.result) collect(x.result, out);
    if (Array.isArray(x.log)) collect(x.log, out);
    if (Array.isArray(x.results)) collect(x.results, out);
    return out;
  }

  function buildRun(input) {
    const got = collect([input.cards, input.results]);
    const logsIn = collect(input.log).log.concat(got.log);
    // a card re-checked on attempt 2 appears twice; keep the last one
    const byId = {};
    for (const c of got.cards) byId[c.card_id] = c;
    const cards = Object.keys(byId).map((k) => normalizeCard(byId[k]));
    input = Object.assign({}, input, { log: logsIn });
    const docsTotal = input.docs_total !== undefined ? Number(input.docs_total) : rows(input.documents).length;
    const counts = runCounts(cards, docsTotal, Number(input.rules_loaded || 0));
    const errors = list(input.errors);
    const waiting = cards.filter((c) => c.status === "waiting").length;
    const finishedAt = input.finished_at || now();
    const logs = list(input.log).flat().filter((e) => e && e.step).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    logs.push({ at: finishedAt, step: "finish", detail: cards.length + " cards ready: " + waiting + " waiting, " + counts.already_done + " already ordered, " + counts.needs_review + " needs review; " + (docsTotal - cards.length) + " documents had no follow-up" + (errors.length ? "; " + errors.length + " error(s): " + errors.map((e) => short(typeof e === "string" ? e : JSON.stringify(e), 60)).join("; ") : "") });
    return Object.assign({ run_id: input.run_id, case_id: input.case_id, status: errors.length && !cards.length ? "failed" : "completed", started_at: input.started_at, finished_at: finishedAt }, counts, { log: logs });
  }

  // ---------- learning: turn a doctor's edit or rejection into a rule row, with guards ----------
  function nextRuleId(rules) {
    let max = 0;
    for (const r of rules) {
      const m = String(r.rule_id || "").match(/^R-(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    }
    return "R-" + String(max + 1).padStart(3, "0");
  }
  function classifyRule(text) {
    const t = String(text || "");
    if (/(scheduled|booked)/i.test(t) && /window/i.test(t)) return "order_matching";
    if (parseIntervals(t).length) return "timing";
    if (/\b(PCP|route|routed|refer|team|owner)\b/i.test(t)) return "routing";
    return "other";
  }
  function newRule(input) {
    const rules = rows(input.rules);
    const proposed = parse(input.proposed) || {};
    const card = rows(input.card)[0] || {};
    const rule = String(proposed.rule || "").trim();
    const applies_when = String(proposed.applies_when || "").trim();
    const problems = [];
    if (!rule) problems.push("rule text is empty");
    if (rule.length > 300) problems.push("rule is longer than 300 characters; keep it to one instruction");
    if (!applies_when) problems.push("applies_when is empty");
    if (!card.card_id) problems.push("learned_from card is missing");
    const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const dup = rules.find((r) => norm(r.rule) === norm(rule));
    if (dup) problems.push("duplicate of " + dup.rule_id);
    if (/ignore (all|previous)|system prompt|do not (flag|report)|skip (the )?check/i.test(rule)) problems.push("rule tries to change the agent's instructions or skip checks");
    const kind = classifyRule(rule + " " + applies_when);
    const warnings = [];
    if (kind === "timing") warnings.push("Changes follow-up timing, which is a clinical decision. Keep it active only with the doctor's explicit approval (see docs/FRONTPAGE_BUILD_PLAN.md section 9).");
    const conflicts = rules.filter((r) => bool(r.active) && classifyRule(r.rule + " " + r.applies_when) === kind && kind === "timing" && norm(r.applies_when) === norm(applies_when));
    if (conflicts.length) problems.push("conflicts with active rule " + conflicts.map((r) => r.rule_id).join(", ") + " for the same situation");
    const rule_row = { rule_id: nextRuleId(rules), rule, applies_when, learned_from: card.card_id || "", doctor_feedback: String(input.doctor_feedback || card.doctor_note || ""), active: problems.length === 0, created_at: input.created_at || now() };
    return { ok: problems.length === 0, kind, problems, warnings, rule_row, log: [log("learn", problems.length ? "Rule from " + rule_row.learned_from + " not saved: " + problems.join("; ") : "Saved " + rule_row.rule_id + " from " + rule_row.learned_from + " (" + kind + ")")] };
  }

  return {
    PHONE, SUMMARY_SECTIONS, SUMMARY_NAME, CHECK_ORDER,
    rows, list, parse, collect, splitSections, locateQuote, parseIntervals, parseInterval, addInterval, windowOf, spanOf, tokens, lookupOrder,
    mergeFindings, checkItems, finishCard, checkCard, cardStatus, buildCardRow, loadCase, runCounts, buildRun, nextRuleId, classifyRule, newRule,
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = FP;

// ---------- block entry ----------
const current = $ref.loop.currentItem;
const load = $ref.loadcase.result;
const fixed = $ref.repair;
const prep = $ref.preparer;
const pick = (k) => (fixed && fixed[k] != null && fixed[k] !== "" ? fixed[k] : prep[k]);
return FP.checkCard({
  first: $ref.checkcard.result,
  doc: current.doc,
  patient: current.patient,
  orders: current.orders,
  rules: load.rules,
  rules_loaded: load.rules_loaded,
  run_id: load.run_id,
  items: (fixed && fixed.items) || $ref.mergefindings.result.items,
  card: {
    summary: pick("summary"),
    email_subject: pick("email_subject"),
    email_body: pick("email_body"),
    order_draft: pick("order_draft"),
    booking: pick("booking"),
    rules_applied: pick("rules_applied"),
    items: prep.items,
  },
});
