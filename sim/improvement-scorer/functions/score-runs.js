function parseJson(v, fallback) {
  if (v === null || v === undefined) return fallback
  if (typeof v === 'string') {
    try { return JSON.parse(v) } catch (e) { return fallback }
  }
  return v
}
function rowData(r) { return (r && r.data) ? r.data : (r || {}) }
function num(v) { const n = Number(v); return isFinite(n) ? n : 0 }
function round3(x) { return Math.round(x * 1000) / 1000 }
function rows(r) {
  const a = parseJson(r, [])
  return Array.isArray(a) ? a.map(rowData) : []
}
let runRows = null, cardRows = null
try { runRows = $ref.queryruns.rows } catch (e) { runRows = null }
try { cardRows = $ref.querycards.rows } catch (e) { cardRows = null }
const runs = rows(runRows)
const cards = rows(cardRows)
const scoredAt = new Date().toISOString()

const byRun = {}
for (const c of cards) {
  const k = String(c.run_id)
  if (!byRun[k]) byRun[k] = []
  byRun[k].push(c)
}
runs.sort((a, b) => String(a.started_at || '').localeCompare(String(b.started_at || '')))

const scores = runs.map((run) => {
  const rc = byRun[String(run.run_id)] || []
  const notes = []
  let needs = 0, checks = 0, failed = 0, approved = 0, edited = 0, rejected = 0, applied = 0
  for (const c of rc) {
    if (c.status === 'needs_review') needs++
    if (c.status === 'approved') approved++
    if (c.status === 'edited') edited++
    if (c.status === 'rejected') rejected++
    const cl = parseJson(c.checks, [])
    if (Array.isArray(cl)) for (const k of cl) { checks++; if (k && k.pass === false) failed++ }
    const ra = parseJson(c.rules_applied, [])
    if (Array.isArray(ra)) applied += ra.length
  }
  const decided = approved + edited + rejected
  if (rc.length === 0) notes.push('no cards found for this run; rates are 0')
  if (decided === 0) notes.push('no cards decided yet; decision rates set to 0')
  return {
    scored_at: scoredAt,
    run_id: String(run.run_id),
    case_id: String(run.case_id === undefined || run.case_id === null ? '' : run.case_id),
    started_at: String(run.started_at === undefined || run.started_at === null ? '' : run.started_at),
    docs_total: num(run.docs_total),
    cards: rc.length,
    needs_review_rate: rc.length ? round3(needs / rc.length) : 0,
    failed_check_rate: checks ? round3(failed / checks) : 0,
    repaired: num(run.repaired),
    lessons_loaded: num(run.rules_loaded),
    lessons_applied: applied,
    cards_decided: decided,
    accepted_unchanged_rate: decided ? round3(approved / decided) : 0,
    edited_rate: decided ? round3(edited / decided) : 0,
    rejected_rate: decided ? round3(rejected / decided) : 0,
    note: notes.join('; '),
  }
})

let trend = 'Not enough runs to compare.'
let verdict = 'not enough runs'
if (scores.length >= 2) {
  const latest = scores[scores.length - 1]
  let prev = null
  for (let i = scores.length - 2; i >= 0; i--) {
    if (scores[i].case_id === latest.case_id) { prev = scores[i]; break }
  }
  if (!prev) prev = scores[scores.length - 2]
  trend = 'needs-review rate went from ' + prev.needs_review_rate + ' to ' + latest.needs_review_rate +
    '; lessons applied went from ' + prev.lessons_applied + ' to ' + latest.lessons_applied
  verdict = latest.needs_review_rate < prev.needs_review_rate ? 'better'
    : latest.needs_review_rate > prev.needs_review_rate ? 'worse' : 'no change'
}
return { scores, trend, verdict, runs_scored: scores.length }
