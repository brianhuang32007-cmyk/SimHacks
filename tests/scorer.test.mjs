import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const code = readFileSync(new URL('../sim/improvement-scorer/functions/score-runs.js', import.meta.url), 'utf8')
const run = (runs, cards) => {
  const $ref = {
    queryruns: { rows: runs.map((data, i) => ({ id: 'r' + i, data })) },
    querycards: { rows: cards.map((data, i) => ({ id: 'c' + i, data })) },
    queryrules: { rows: [] },
  }
  return new Function('$ref', '$env', code)($ref, {})
}
const card = (run_id, status, checks = [], rules_applied = []) => ({ run_id, status, checks, rules_applied })

test('rates for a hand-made run', () => {
  const out = run(
    [{ run_id: 'a', case_id: 'X', started_at: '2026-01-01', docs_total: 4, repaired: 1, rules_loaded: 3 }],
    [
      card('a', 'needs_review', [{ pass: true }, { pass: false }], [{ rule_id: 'r1' }]),
      card('a', 'approved', [{ pass: true }, { pass: true }], [{ rule_id: 'r1' }, { rule_id: 'r2' }]),
      card('a', 'edited', [{ pass: true }]),
      card('a', 'rejected', [{ pass: true }]),
    ]
  )
  const s = out.scores[0]
  assert.equal(s.cards, 4)
  assert.equal(s.needs_review_rate, 0.25)
  assert.equal(s.failed_check_rate, 0.167)
  assert.equal(s.cards_decided, 3)
  assert.equal(s.accepted_unchanged_rate, 0.333)
  assert.equal(s.edited_rate, 0.333)
  assert.equal(s.rejected_rate, 0.333)
  assert.equal(s.lessons_applied, 3)
  assert.equal(s.lessons_loaded, 3)
  assert.equal(s.repaired, 1)
})

test('JSON given as strings', () => {
  const out = run(
    [{ run_id: 'a', started_at: '1' }],
    [card('a', 'approved', JSON.stringify([{ pass: false }, { pass: true }]), JSON.stringify([{ rule_id: 'r' }]))]
  )
  assert.equal(out.scores[0].failed_check_rate, 0.5)
  assert.equal(out.scores[0].lessons_applied, 1)
})

test('zero decided cards', () => {
  const out = run([{ run_id: 'a', started_at: '1' }], [card('a', 'waiting')])
  const s = out.scores[0]
  assert.equal(s.cards_decided, 0)
  assert.equal(s.accepted_unchanged_rate, 0)
  assert.match(s.note, /no cards decided/)
})

test('better verdict when needs_review_rate drops', () => {
  const out = run(
    [
      { run_id: 'a', case_id: 'X', started_at: '1' },
      { run_id: 'b', case_id: 'X', started_at: '2' },
    ],
    [card('a', 'needs_review'), card('a', 'approved'), card('b', 'approved'), card('b', 'approved')]
  )
  assert.equal(out.verdict, 'better')
  assert.match(out.trend, /from 0.5 to 0/)
  assert.equal(out.runs_scored, 2)
})

test('not enough runs with one run', () => {
  const out = run([{ run_id: 'a', started_at: '1' }], [])
  assert.equal(out.verdict, 'not enough runs')
})
