// BIND
const U = (x) => (x && typeof x === 'object' && x.result && typeof x.result === 'object' ? x.result : x);
const checked = U($ref.mergechecks) || {};
const arb = $ref.arbitrator; // null when the two readers agreed
const inv = $ref.investigator; // null when no order needed explaining
// END BIND

// Adds the Arbitrator's rulings and the Investigator's findings to the items. Nothing is ever dropped:
// an item the Arbitrator did not confirm is flagged so a person reads the card.
const rulings = (arb && Array.isArray(arb.rulings) ? arb.rulings : []).filter((r) => r && r.id);
const findings = (inv && Array.isArray(inv.findings) ? inv.findings : []).filter((f) => f && f.id);
let flagged = 0;
const items = (checked.items || []).map((it) => {
  const x = { ...it };
  const r = rulings.find((q) => q.id === it.id);
  if (r) {
    const word = String(r.ruling || 'unclear').replace(/_/g, ' ');
    x.notes = `${x.notes} Arbitrator (listed only by the ${it.found_by}): ${word}. ${String(r.reason || '').slice(0, 240)}`;
    if (r.ruling !== 'follow_up') { x.verified = false; flagged += 1; }
  }
  const f = findings.find((q) => q.id === it.id);
  if (f) {
    x.notes = `${x.notes} Investigator: ${String(f.explanation || '').slice(0, 300)} (${String(f.same_follow_up || 'cannot_tell').replace(/_/g, ' ')}).`;
    if (f.same_follow_up !== 'likely_different') flagged += 1; // a person should confirm it is not a duplicate order
  }
  return x;
});
const counters = { ...(checked.counters || {}) };
counters.needs_review = items.filter((x) => !x.verified).length + (checked.still_rejected || 0);
return { ...checked, items, counters, flagged, arbitrated: rulings.length, investigated: findings.length };
