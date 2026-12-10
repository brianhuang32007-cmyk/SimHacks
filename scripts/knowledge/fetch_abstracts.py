"""Fetch PubMed abstracts (NCBI E-utilities, XML) and write one Markdown doc per paper.

Usage: python3 -I fetch_abstracts.py <out dir>
Makes two NCBI requests (PMC-to-PMID conversion, then one batched efetch). Writes one
Markdown file per paper plus _manifest.tsv (file, ref, use, category, title, journal, year,
pmid), which upload order and tags follow. Author affiliations and contact details are
left out on purpose.
"""
import json
import os
import sys
import urllib.request
import xml.etree.ElementTree as ET

out_dir = sys.argv[1]
os.makedirs(out_dir, exist_ok=True)

EVID, DESIGN, METRIC, GUIDE = ("people-only: problem evidence", "people-only: design",
                               "people-only: metrics", "REVIEWER-ONLY: clinical guideline")
# (ref, pmid or pmcid, category, use, how Frontpage uses it)
SOURCES = [
    ("R10", "22183961", "evidence", EVID, "Up to 35.7% of radiology results in ambulatory care were not followed up, missed cancer diagnoses were among the harms, and the review found few guidelines on who is responsible for notification and follow-up. Frontpage gives every explicit recommendation an owner and tracks it to closure."),
    ("R11", "21300992", "evidence", EVID, "Inpatient results went unfollowed in 20.04% to 61.6% of tests, and the problems concentrated in critical results and in patients moving across care settings, which is the discharge hand-off Frontpage watches."),
    ("A1", "29502651", "evidence", EVID, "Pitch: how often reports carry a follow-up imaging recommendation, and how many of those are completed."),
    ("A2", "24316231", "evidence", EVID, "Pitch and Finder design: nodules mentioned only in the Findings section were followed up least, so the Finder reads Findings as well as Impression."),
    ("A3", "16027454", "evidence", EVID, "Pitch: test results that return after discharge, and how often physicians do not know about them."),
    ("A4", "PMC6625441", "evidence", EVID, "Pitch: incidental nodules missed at care transitions; explicit mention in the discharge summary was associated with timely follow-up, which is why Frontpage reconciles reports against discharge documents."),
    ("A5", "17592105", "evidence", EVID, "Pitch: workups recommended at discharge that were never completed."),
    ("B2", "24485759", "communication", DESIGN, "Urgency vocabulary for routing (category 1, 2, 3). Record a category only when the report states one; never assign it."),
    ("B3", "26092592", "communication", DESIGN, "Finder design: classify wording as conditional or absolute. Conditional recommendations are completed less often, so they must be tracked, not dropped."),
    ("B4", "PMC5977608", "communication", DESIGN, "Finder design: many recommendations omit the interval or modality, so 'not stated' is a valid output and must never be filled in."),
    ("C4", "35606263", "accreditation", METRIC, "Metrics Frontpage can report for closing the loop on noncritical actionable incidental findings."),
    ("D1", "PMC8289959", "nlp-methods", DESIGN, "Output schema template: recommendation, time period, reason, conditionality, strength and negation."),
    ("D2", "PMC11339516", "nlp-methods", DESIGN, "Guardrail evidence: the model added text the radiologist never wrote, so every extracted field must match an exact span of the source."),
    ("D3", "43076966", "nlp-methods", DESIGN, "Recent LLM extraction accuracy on recommendations for additional imaging; most recommendations state no time frame."),
    ("D4", "PMC7233090", "nlp-methods", DESIGN, "Test case: recommendations that branch by patient risk. Keep both branches verbatim and route to a reviewer."),
    ("D5", "23354284", "nlp-methods", DESIGN, "Classic NLP baseline for finding follow-up recommendation sentences."),
    ("D6", "23548405", "nlp-methods", EVID, "NLP detection of recommendations for incidental findings, and how often discharge instructions left them out."),
    ("E1", "28240562", "clinical-guideline", GUIDE, "Reviewer reference only. Frontpage never sets or changes an interval; the guideline itself gives intervals as ranges to leave room for clinical judgment."),
]

pmcids = [s[1] for s in SOURCES if s[1].startswith("PMC")]
conv_url = ("https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/?format=json&tool=frontpage-kb&ids="
            + ",".join(pmcids))
with urllib.request.urlopen(conv_url, timeout=60) as resp:
    pmc_to_pmid = {r["pmcid"]: str(r["pmid"]) for r in json.load(resp).get("records", []) if r.get("pmid")}

rows = []
for ref, ident, cat, use, why in SOURCES:
    pmid = pmc_to_pmid.get(ident) if ident.startswith("PMC") else ident
    if not pmid:
        print("NO PMID for", ref, ident)
        continue
    rows.append((ref, pmid, ident if ident.startswith("PMC") else None, cat, use, why))

ids = ",".join(r[1] for r in rows)
url = ("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&retmode=xml"
       f"&rettype=abstract&tool=frontpage-kb&id={ids}")
with urllib.request.urlopen(url, timeout=60) as resp:
    raw = resp.read()
root = ET.fromstring(raw)


def txt(el):
    return " ".join("".join(el.itertext()).split()) if el is not None else ""


arts = {}
for pa in root.iter("PubmedArticle"):
    mc = pa.find("MedlineCitation")
    arts[txt(mc.find("PMID"))] = pa

made = []
for ref, pmid, pmc, cat, use, why in rows:
    pa = arts.get(pmid)
    if pa is None:
        print("MISSING", ref, pmid)
        continue
    art = pa.find("MedlineCitation/Article")
    title = txt(art.find("ArticleTitle"))
    journal = txt(art.find("Journal/Title"))
    year = txt(art.find("Journal/JournalIssue/PubDate/Year")) or txt(art.find("Journal/JournalIssue/PubDate/MedlineDate"))[:4]
    authors = [f"{txt(a.find('LastName'))} {txt(a.find('Initials'))}".strip()
               for a in art.findall("AuthorList/Author") if a.find("LastName") is not None]
    auth = ", ".join(authors[:3]) + (" et al." if len(authors) > 3 else "")
    doi = next((txt(e) for e in art.findall("ELocationID") if e.get("EIdType") == "doi"), "")
    parts = []
    for a in art.findall("Abstract/AbstractText"):
        label = a.get("Label")
        parts.append(f"{label}: {txt(a)}" if label else txt(a))
    abstract = "\n\n".join(parts) or "(No abstract in PubMed.)"
    links = f"PubMed: https://pubmed.ncbi.nlm.nih.gov/{pmid}/"
    if pmc:
        links += f" · Full text: https://pmc.ncbi.nlm.nih.gov/articles/{pmc}/"
    if doi:
        links += f" · DOI: https://doi.org/{doi}"
    slug = "".join(c if c.isalnum() else "-" for c in title.lower())[:60].strip("-")
    fname = f"{ref}-{slug}.md"
    doc = (f"# {ref}: {title}\n\n{auth} {journal}, {year}.\n\n{links}\n\n"
           f"Use: {use}. Category: {cat}. Abstract retrieved 2026-12-09 through NCBI E-utilities.\n\n"
           f"## Abstract\n\n{abstract}\n\n## How Frontpage uses it\n\n{why}\n")
    open(os.path.join(out_dir, fname), "w").write(doc)
    made.append((fname, ref, use, cat, title, journal, year, pmid))

with open(os.path.join(out_dir, "_manifest.tsv"), "w") as f:
    for m in made:
        f.write("\t".join(str(x) for x in m) + "\n")
for m in made:
    print(m[1], m[7], m[6], m[5][:30], "|", m[4][:80])
