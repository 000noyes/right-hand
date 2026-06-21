// The value block: quantify what the run saved AND name what it will never take.
// Every run can state both, so the tool is honest about its 70/30 line (it
// handles the buffer; it never decides the human-kept 30%). Pure and tested.

const MINUTES_PER_LEDGER_ITEM = 1.5; // a documented heuristic: the rough minutes
// a founder spends reading, deciding, and filing one routine item by hand. The
// ledger is exactly the set the buffer handled so the founder did not have to.

/**
 * @param {object} brief
 * @param {{ manifest?: string[], humanKept?: string[] }} [opts]
 * @returns {{ items_ingested: number, items_triaged: number, minutes_returned: number, human_kept: string[] }}
 */
export function computeValue(brief, opts = {}) {
  const triaged = (brief.needs_you || []).length + (brief.ledger || []).length;
  const items_ingested = opts.manifest ? opts.manifest.length : triaged;
  const minutes_returned = Math.round((brief.ledger || []).length * MINUTES_PER_LEDGER_ITEM);
  return {
    items_ingested,
    items_triaged: triaged,
    minutes_returned,
    human_kept: opts.humanKept || [],
  };
}
