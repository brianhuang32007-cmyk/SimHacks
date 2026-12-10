import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const code = readFileSync(new URL('../sim/legal-researcher/functions/quote-check.js', import.meta.url), 'utf8')
const run = (content, quotes) => {
  const $ref = {
    librarysearch: { results: [{ content, documentName: 'doc.md' }] },
    legalresearcher: { passages: quotes.map((quote) => ({ quote, source: 'doc.md' })) },
  }
  return new Function('$ref', '$env', code)($ref, {})
}
const text = 'Appointment reminders may be sent without a new approval once the order is approved.\n\nUse only the email address on file.'

test('exact quote is kept', () => {
  const r = run(text, ['Use only the email address on file.'])
  assert.equal(r.passages.length, 1)
  assert.equal(r.all_quotes_found, true)
})
test('paraphrase is rejected', () => {
  const r = run(text, ['Reminders can go out without extra approval after the order is approved.'])
  assert.equal(r.passages.length, 0)
  assert.equal(r.rejected.length, 1)
  assert.equal(r.all_quotes_found, false)
})
test('whitespace differences are tolerated', () => {
  const r = run(text, ['Appointment   reminders may be sent\nwithout a new approval once the order is approved.  Use only'])
  assert.equal(r.passages.length, 1)
})
