// Types for the generated backend library (frontpage.js, from backend/lib/frontpage.js). Only what the
// dashboard's server routes call is typed here.
export interface NewRuleResult {
  ok: boolean;
  kind: "timing" | "routing" | "order_matching" | "other";
  problems: string[];
  warnings: string[];
  rule_row: {
    rule_id: string;
    rule: string;
    applies_when: string;
    learned_from: string;
    doctor_feedback: string;
    active: boolean;
    created_at: string;
  };
}

declare const FP: {
  newRule(input: {
    rules: unknown[];
    card: unknown[];
    proposed: { rule?: string; applies_when?: string };
    doctor_feedback?: string;
    created_at?: string;
  }): NewRuleResult;
};

export default FP;
