#!/usr/bin/env bash
# Creates the fp_ tables from docs/contract.md and loads fixtures/seed. Needs a signed-in session:
#   sim login && sim configure --set-workspace <workspaceId>
# Takes no secrets. Not run automatically.
set -euo pipefail
cd "$(dirname "$0")/.."
SEED=fixtures/seed

s() { printf '{"name":"%s","type":"%s"%s}' "$1" "$2" "${3:+,$3}"; }
U='"required":true,"unique":true'
mk() { # mk <table> <columns...>
  local t="$1"; shift
  local cols; cols=$(IFS=,; echo "$*")
  echo "creating $t"
  sim tables create --name "$t" --schema "{\"columns\":[${cols}]}"
}

mk fp_patients "$(s patient_id string "$U")" "$(s name string)" "$(s age number)" "$(s sex string)" "$(s smoker boolean)" "$(s pcp string)"
mk fp_documents "$(s doc_id string "$U")" "$(s case_id string)" "$(s patient_id string)" "$(s doc_type string)" "$(s ordered_for string)" "$(s doc_date string)" "$(s title string)" "$(s text string)"
mk fp_orders "$(s order_id string "$U")" "$(s patient_id string)" "$(s order_type string)" "$(s description string)" "$(s ordered_date string)" "$(s status string)"
mk fp_cards "$(s card_id string "$U")" "$(s run_id string)" "$(s case_id string)" "$(s doc_id string)" "$(s patient_id string)" "$(s patient_label string)" "$(s urgency string)" "$(s summary string)" "$(s items json)" "$(s order_draft string)" "$(s email_subject string)" "$(s email_body string)" "$(s booking string)" "$(s checks json)" "$(s rules_applied json)" "$(s status string)" "$(s doctor_note string)" "$(s created_at string)" "$(s labels json)"
mk fp_runs "$(s run_id string "$U")" "$(s case_id string)" "$(s status string)" "$(s started_at string)" "$(s finished_at string)" "$(s docs_total number)" "$(s cards number)" "$(s items_found number)" "$(s caught_by_auditor number)" "$(s quotes_rejected number)" "$(s repaired number)" "$(s already_done number)" "$(s needs_review number)" "$(s rules_loaded number)" "$(s rules_applied number)" "$(s log json)"
mk fp_labels "$(s label_id string "$U")" "$(s name string)" "$(s color string)"
mk fp_rules "$(s rule_id string "$U")" "$(s rule string)" "$(s applies_when string)" "$(s learned_from string)" "$(s doctor_feedback string)" "$(s active boolean)" "$(s created_at string)"

# Load typed rows from JSON (tables are addressed by name; the default workspace must be set).
for t in fp_patients fp_documents fp_orders fp_rules; do
  echo "loading $t"
  sim tables rows create "$t" --rows "@$SEED/$t.json"
done
# fp_labels has no sample rows in the fixtures. Alternative load path for any table via CSV:
#   sim tables import "$SEED/<table>.csv" --table-id <tableId> --mode append
echo done
