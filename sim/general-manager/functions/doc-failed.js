// Runs when a step for one document fails, so one bad document never stops the run.
const item = $ref.parallel.currentItem;
const err = ($ref.finder && $ref.finder.error) || ($ref.auditor && $ref.auditor.error) || ($ref.repair && $ref.repair.error) || ($ref.writer && $ref.writer.error) || 'a step failed';
return { card: null, card_ok: false, failed: true, repair_requests: [], counters: {}, repaired: false, doc_id: item.doc.doc_id, error: String(err).slice(0, 300) };
