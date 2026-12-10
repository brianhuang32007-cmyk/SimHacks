// GENERATED from backend/lib/frontpage.js by backend/scripts/build-sim-functions.mjs. Do not edit here.
// Pick card. Before the fp_cards insert: takes the attempt-2 card if the recheck ran, otherwise the attempt-1 card. Output: card_row.

// ---------- block entry ----------
const again = $ref.recheckcard.result;
const first = $ref.checkcard.result;
return { card_row: (again && again.card_row) || (first && first.card_row) || null };
