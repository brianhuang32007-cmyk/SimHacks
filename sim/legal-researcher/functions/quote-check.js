const norm = (s) => String(s == null ? '' : s).replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim()
let results = $ref.librarysearch.results
if (typeof results === 'string') {
  try { results = JSON.parse(results) } catch (e) { results = [] }
}
if (!Array.isArray(results)) results = []
const corpus = results.map((r) => norm(r && (r.content != null ? r.content : r.text))).join(' ')
let passages = $ref.legalresearcher.passages
if (typeof passages === 'string') {
  try { passages = JSON.parse(passages) } catch (e) { passages = [] }
}
if (!Array.isArray(passages)) passages = []
const kept = []
const rejected = []
for (const p of passages) {
  const q = norm(p && p.quote)
  if (q.length > 0 && corpus.includes(q)) kept.push(p)
  else rejected.push(p)
}
return { passages: kept, rejected, all_quotes_found: rejected.length === 0 }
