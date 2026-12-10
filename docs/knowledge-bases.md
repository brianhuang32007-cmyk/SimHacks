# Frontpage knowledge bases in Sim

Four knowledge bases in the Sim folder **Frontpage** in the team workspace (brianhuang32007-cmyk's Workspace, the one the judges open), built 2026-12-09 from the docs pushed to this repo, the Open-i link in [openi-test-data.md](openi-test-data.md) and the references in [FRONTPAGE_BUILD_PLAN.md](FRONTPAGE_BUILD_PLAN.md) §15.3. The originals stay in Pınar's Workspace as a backup. This guide is also stored in the Project spec base, so Sim chat can answer questions about the bases. Run `sim kb list -w <workspace>` for their IDs. To rebuild them, see [scripts/knowledge/](../scripts/knowledge/README.md). The research index is in [research-references.md](research-references.md).

The Legal Researcher workflow ([sim/legal-researcher](../sim/legal-researcher/workflow.ts)) searches its own base, `frontpage-legal-and-policy-library`, which this guide does not cover.

## The four bases

| Base | What it holds | Source and refresh | Who may search it |
| :- | :- | :- | :- |
| Frontpage · Project spec | The Markdown docs pushed to this repo (README, CONTRIBUTING, docs/, the dashboard and workflow READMEs, the original concept draft) and this guide | Snapshot of main; each document's `last_commit` tag names its commit. Upload again after a push | Builders, Sim chat, the review-package writer. Filter `doc_status equals current` |
| Frontpage · Open-i real reports | 3,955 de-identified Indiana University chest X-ray reports, one report per chunk, text unmodified | NLM Open-i report bundle (NLMCXR_reports.tgz) | Test and evaluation workflows only. These are inputs, not guidance |
| Frontpage · Research references | The build plan's references R1–R11, the five FHIR R4 resources the data model maps to, 23 extra sources (missed follow-up studies, ACR, Joint Commission and ONC standards for communicating and closing the loop on results, NLP and LLM extraction studies, a reviewer-only Fleischner abstract), and an index document with verified quotes and the use of each source | Website connectors for R1–R5, R7, the R9 landing page, five FHIR pages and three extra web pages, synced weekly. Uploaded: the index, 18 paper abstracts from NCBI (PubMed and PMC block crawlers), and five PDFs (FDA CDS guidance, ACR communication practice parameter, two Joint Commission documents, ONC SAFER Guide 8). R6 (needs JavaScript) and R8 (hhs.gov blocks automated readers) are not stored | People only: the pitch, the judges' questions, design. Never attach to a runtime agent |
| Frontpage · Sim docs | 174 docs.sim.ai pages on workflows, blocks, tables, knowledge bases, CLI, agents, chat, files, MCP, logs, getting started and the workflow API | Website connector on docs.sim.ai, synced weekly. Three pages exceed the connector's 2 MB limit (execute-workflow API, apply-operations API, CLI reference); their Markdown versions are uploaded | Builders and Sim chat |

## Retrieval rules (from the build plan)

1. The Finder, Auditor and Checker work only from the case's own documents. Do not give them any of these bases. The plan says: "Do not infer a follow-up from nodule size, age, risk factors or guidelines."
2. A runtime agent that reads the spec base filters on `doc_status equals current`. `frontpage-context.md` is the superseded concept draft (`superseded-draft`). Its demo guideline table and its learned smoker rule must never reach a run.
3. Lessons stay typed rows in the `lessons` table (workflow W5). A knowledge base must not stand in for them: the plan allows "a typed operational rule, never free-form instructions injected into every prompt."
4. The competitor pages in the research base describe guideline-driven scheduling. Use them to explain how Frontpage differs, never as a pattern. Frontpage never sets or changes an interval.
5. Open-i reports are real de-identified reports under CC BY-NC-ND 4.0. Cite the source, do not modify the text, non-commercial use only. Subsets come from a keyword heuristic, not ground truth.

## Tags

| Base | Tags |
| :- | :- |
| Project spec | `file_path`, `doc_status` (current, superseded-draft, background), `doc_kind`, `last_commit`, `last_pushed` |
| Open-i real reports | `subset` (explicit-interval: 10, recommendation-language: 343, clinical-correlation-only: 18, no-recommendation-language: 3,584), `source`, `license`, `uid_range` |
| Research references | `ref_id`, `use` and `category` on the uploaded documents (`use` values: people-only and REVIEWER-ONLY); `Section` and `Last Modified` on connector pages |
| Sim docs | `Section` (first path segment, such as workflows or cli) and `Last Modified` |

## Wiring a base into a workflow

1. Add a **Knowledge** block, set **Operation** to **Search** and pick the base. One block searches one base.
2. Set **Search Query** (for example `<start.question>`), **Tag Filters**, or both. Filters combine with AND.
3. Reference `<knowledge.results>` in the next Agent's prompt. Each result has `content`, `documentName`, `sourceUrl`, `metadata` (the tags), `similarity` and `rank`. Keep the returned order.
4. In workflow code, a base is a workspace resource: `knowledgeBase('key')`, as in `sim/legal-researcher/workflow.ts`.
5. For codes and IDs such as `CXR2334` or `RQS`, set **Retrieval Mode** to **Hybrid** (advanced mode).

From the CLI:

```bash
sim kb list
sim kb search --kb <Open-i base ID> --top-k 12 \
  --tag-filters '[{"tagName":"subset","operator":"eq","value":"explicit-interval"}]'
sim kb search --kb <Project spec base ID> --query "what does AWAITING_BOOKING mean" \
  --tag-filters '[{"tagName":"doc_status","operator":"eq","value":"current"}]'
```

## Ready-made queries

| Goal | Base | Query | Tag filter |
| :- | :- | :- | :- |
| The 10 real reports with a written interval | Open-i | (none, tags only) | `subset equals explicit-interval` |
| Hard negatives: "clinical correlation" only | Open-i | (none, tags only) | `subset equals clinical-correlation-only` |
| Real conditional recommendations | Open-i | "if none are available recommend follow-up imaging" | `subset equals recommendation-language` |
| What REQUESTED means for an appointment | Project spec | "requested waitlisted canceled confirmed appointment status" | `doc_status equals current` |
| The case state machine | Project spec | "lifecycle AWAITING_BOOKING NEEDS_REBOOKING ESCALATED" | `doc_kind equals build-plan` |
| How often follow-up is missed (pitch) | Research | "how often are radiology test results not followed up" | none |
| Why conditional recommendations must be tracked | Research | "conditional versus absolute recommendation adherence" | `category equals communication` |
| How a Loop iterates over table rows | Sim docs | "loop block over table rows" | none |
| Async execution of a deployed workflow | Sim docs | "execute workflow API async" | none |

## Refresh

- Project spec: upload the changed files again (commands in [scripts/knowledge/README.md](../scripts/knowledge/README.md)), or connect the repo with the GitHub connector (repository brianhuang32007-cmyk/SimHacks, branch main, extension filter `.md`) so every push syncs. The connector needs a GitHub account connected in Sim.
- Sim docs and Research references: connectors sync weekly. Use **Sync now** in the base, or `sim kb connectors sync <base ID> <connector ID>`.
- Open-i: static. The NLM bundle has not changed since 2017.
