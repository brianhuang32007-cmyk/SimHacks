# Rebuilding the Frontpage knowledge bases

Everything needed to rebuild the four Sim knowledge bases described in [docs/knowledge-bases.md](../../docs/knowledge-bases.md).

| File | What it does |
| :- | :- |
| [build_openi.py](build_openi.py) | Turns the NLM Open-i report bundle into 7 Markdown files, one report per chunk |
| [fetch_abstracts.py](fetch_abstracts.py) | Writes the 18 paper abstracts for the research base, using NCBI E-utilities |
| [sources.json](sources.json) | Chunking settings, Website connector settings, and the PDF and Markdown downloads |
| [tags/](tags/) | Tag definitions for each base. Upload `--tag` values follow their tag1–tag7 order |

No data is stored here. Open-i is CC BY-NC-ND 4.0, and the papers and PDFs belong to their publishers. The scripts and URLs fetch them. No workspace or base IDs either: get them with `sim kb list -w <workspace>`.

Both scripts were re-run on 2026-12-09 and reproduced the uploaded files byte for byte (all 7 Open-i files, and the 16 extra-source abstracts).

## Commands

These are the commands the bases were built with on 2026-12-09 (Sim CLI 2.3.9). `W` is the workspace ID.

```bash
sim kb mkdir Frontpage -w $W

# 1. Project spec: every Markdown doc on main
sim kb create -w $W --folder Frontpage --name "Frontpage · Project spec" \
  --chunking-config '{"maxSize":800,"minSize":100,"overlap":120,"strategy":"text"}'
sim kb tags save <spec id> -w $W --definitions @scripts/knowledge/tags/project-spec.json
sim kb documents upload <spec id> <file> -w $W --recipe markdown \
  --tag <repo path> <current|superseded-draft|background> <doc_kind> <last commit> <YYYY-MM-DD>

# 2. Open-i real reports
curl -LO https://openi.nlm.nih.gov/imgs/collections/NLMCXR_reports.tgz && tar -xzf NLMCXR_reports.tgz
python3 -I scripts/knowledge/build_openi.py ecgen-radiology openi-out
sim kb create -w $W --folder Frontpage --name "Frontpage · Open-i real reports" \
  --chunking-config '{"maxSize":1024,"minSize":1,"overlap":0,"strategy":"regex","strategyOptions":{"pattern":"(?=\\n### CXR)","strictBoundaries":true}}'
sim kb tags save <openi id> -w $W --definitions @scripts/knowledge/tags/openi.json
# one upload per row of openi-out/_manifest.csv; no --recipe, so the base's regex split applies
sim kb documents upload <openi id> openi-out/<file> -w $W --lang en \
  --tag <subset> "NLM Open-i IU CXR (Demner-Fushman 2016)" "CC BY-NC-ND 4.0" <first_uid>-<last_uid>

# 3. Research references
sim kb create -w $W --folder Frontpage --name "Frontpage · Research references" \
  --chunking-config '{"maxSize":800,"minSize":100,"overlap":120,"strategy":"auto"}'
sim kb tags save <research id> -w $W --definitions @scripts/knowledge/tags/research.json
# one connector per entry in research.website_connectors
sim kb connectors create <research id> -w $W --connector-type website --sync-interval-minutes 10080 \
  --source-config '<sourceConfig>'
python3 -I scripts/knowledge/fetch_abstracts.py abstracts-out
# one upload per row of abstracts-out/_manifest.tsv (file, ref, use, category, ...)
sim kb documents upload <research id> abstracts-out/<file> -w $W --recipe markdown --tag <ref> "<use>" <category>
# PDFs: download each research.pdf_uploads URL, then upload with its --name and --tag values
# Index: docs/research-references.md with --recipe markdown --tag INDEX people-only index

# 4. Sim docs
sim kb create -w $W --folder Frontpage --name "Frontpage · Sim docs" \
  --chunking-config '{"maxSize":800,"minSize":100,"overlap":120,"strategy":"auto"}'
sim kb connectors create <sim docs id> -w $W --connector-type website --sync-interval-minutes 10080 \
  --source-config '<sim_docs.website_connector>'
# after the first sync: exclude the three oversized pages, then upload their Markdown versions
sim kb connectors documents update <sim docs id> <connector id> -w $W --operation exclude --document <ids>
sim kb documents upload <sim docs id> <file>.md -w $W --recipe markdown --name <name> --tag <section>
```

## Checks

- Wait until every document shows `completed`: `sim kb documents list <id> -w $W`. A finished upload has only started processing.
- Open-i: `sim kb search --kb <openi id> -w $W --top-k 12 --tag-filters '[{"tagName":"subset","operator":"eq","value":"explicit-interval"}]'` returns the 10 interval reports plus the file header.
- Connectors can index junk. Check each new page's title: PubMed shows crawlers a cookie wall, PMC a reCAPTCHA check, and pages that need JavaScript come back empty.
- R10 and R11 in the live research base came from NCBI's text format. `fetch_abstracts.py` writes them in the same format as the other papers.
