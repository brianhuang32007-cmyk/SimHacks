"""Build Sim knowledge-base files from the NLM Open-i IU chest X-ray reports.

Usage: python3 -I build_openi.py <dir with N.xml files> <out dir>

Download and unpack the reports first (about 1 MB):
  curl -LO https://openi.nlm.nih.gov/imgs/collections/NLMCXR_reports.tgz
  tar -xzf NLMCXR_reports.tgz        # gives ecgen-radiology/1.xml ... 3999.xml

Report text is copied verbatim (CC BY-NC-ND 4.0: no modification). Only labels and an
attribution line are added around each report. Subsets come from a keyword heuristic,
not ground truth.
"""
import csv
import os
import re
import sys
import xml.etree.ElementTree as ET

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

REC = re.compile(
    r"\brecommend|\bsuggest|\badvis|follow[- ]?up|\bfurther (evaluation|assessment|"
    r"characterization|imaging|workup|work-up)|\bconsider\b|\bconsideration\b|"
    r"\b(could|can|may|should) be (obtained|performed)|\b(would|may) be (helpful|useful|of benefit)|"
    r"\bis warranted|\brepeat (chest|radiograph|film|imaging|exam|study|x-?ray|pa\b)|"
    r"\bshort[- ]term\b|\bdedicated (ct|views?|radiograph)",
    re.I,
)
INTERVAL = re.compile(
    r"\b(in|within|after|at)\s+(\d+|one|two|three|four|six|several|a few|1-2|2-3|3-4|4-6)"
    r"(\s*(-|to)\s*\d+)?\s*(day|week|month|year)s?\b|\b\d+\s*(-|to)\s*\d+\s*(week|month)s?\b",
    re.I,
)
CORR = re.compile(r"correlat", re.I)

ATTR = ("Source: Indiana University Chest X-ray Collection via NLM Open-i "
        "(Demner-Fushman et al., JAMIA 2016), CC BY-NC-ND 4.0. Report text unmodified.")


def text(el):
    return " ".join("".join(el.itertext()).split()) if el is not None else ""


rows = []
for name in os.listdir(SRC):
    if not re.fullmatch(r"\d+\.xml", name):
        continue
    root = ET.parse(os.path.join(SRC, name)).getroot()
    uid_el = root.find("uId")
    uid = uid_el.get("id") if uid_el is not None else "CXR" + name[:-4]
    sec = {a.get("Label", "").upper(): text(a) for a in root.iter("AbstractText")}
    major = [text(m) for m in root.iter("major")]
    auto = [text(m) for m in root.iter("automatic")]
    images = len(root.findall("parentImage"))
    body = " ".join([sec.get("FINDINGS", ""), sec.get("IMPRESSION", "")])
    if REC.search(body) and INTERVAL.search(body):
        subset = "explicit-interval"
    elif REC.search(body):
        subset = "recommendation-language"
    elif CORR.search(body):
        subset = "clinical-correlation-only"
    else:
        subset = "no-recommendation-language"
    rows.append(dict(uid=uid, n=int(re.sub(r"\D", "", uid) or 0), subset=subset,
                     indication=sec.get("INDICATION", ""), comparison=sec.get("COMPARISON", ""),
                     findings=sec.get("FINDINGS", ""), impression=sec.get("IMPRESSION", ""),
                     mesh=";".join(major), mesh_auto=";".join(auto), images=images))

rows.sort(key=lambda r: r["n"])


def record(r):
    lines = [f"### {r['uid']} (Open-i report {r['n']}, subset: {r['subset']})"]
    lines.append(f"Indication: {r['indication'] or '(none)'}")
    lines.append(f"Comparison: {r['comparison'] or '(none)'}")
    lines.append(f"Findings: {r['findings'] or '(none)'}")
    lines.append(f"Impression: {r['impression'] or '(none)'}")
    lines.append(f"MeSH: {r['mesh'] or '(none)'}")
    lines.append(ATTR)
    return "\n".join(lines)


DESC = {
    "explicit-interval": "Reports whose findings or impression contain recommendation wording AND a time "
                         "interval (for example 'in 3-4 weeks'). Best real-world positives for the Finder "
                         "and for due-date handling.",
    "recommendation-language": "Reports with recommendation or follow-up wording but no interval (for example "
                               "'Consider CT for further evaluation'). Tests conditional and untimed recommendations.",
    "clinical-correlation-only": "Reports whose only hedge is 'clinical correlation'. Hard negatives: a request "
                                 "for correlation is not a follow-up order.",
    "no-recommendation-language": "Reports with none of the heuristic's recommendation words. Mostly negatives; "
                                  "use them to measure false positives.",
}

groups = {}
for r in rows:
    groups.setdefault(r["subset"], []).append(r)

manifest = []
for subset, items in groups.items():
    size = 1000
    parts = [items[i:i + size] for i in range(0, len(items), size)]
    for pi, part in enumerate(parts, 1):
        suffix = f"-part{pi}" if len(parts) > 1 else ""
        fname = f"openi-{subset}{suffix}.md"
        head = (f"# Open-i chest X-ray reports: {subset}{suffix.replace('-', ' ')}\n\n"
                f"{DESC[subset]} {len(part)} reports, {part[0]['uid']} to {part[-1]['uid']}. "
                "Subsets come from a keyword heuristic, not ground truth. Each report below is one chunk.\n\n"
                f"{ATTR}\n")
        with open(os.path.join(OUT, fname), "w") as f:
            f.write(head + "\n" + "\n\n".join(record(r) for r in part) + "\n")
        manifest.append((fname, subset, len(part), part[0]["uid"], part[-1]["uid"]))

with open(os.path.join(OUT, "_manifest.csv"), "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["file", "subset", "reports", "first_uid", "last_uid"])
    w.writerows(manifest)

print("reports:", len(rows))
for k, v in sorted(groups.items()):
    print(f"  {k}: {len(v)}")
for m in manifest:
    print("  file", *m)
