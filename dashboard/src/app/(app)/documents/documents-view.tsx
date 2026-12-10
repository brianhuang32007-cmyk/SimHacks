"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, FileText } from "lucide-react";
import { DocumentViewer } from "@/components/document/document-viewer";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { ApprovalCard, CardStatus, CaseInfo, ClinicalDocument, DocType, Patient } from "@/lib/types";
import { caseShort, formatDate, inboxHref } from "@/components/runs/run-utils";
import { useHotkeys } from "@/components/runs/use-hotkeys";

const TYPE_LABEL: Record<DocType, string> = {
  imaging: "Imaging",
  lab: "Lab",
  pathology: "Pathology",
  discharge: "Discharge",
  specialist_letter: "Specialist letter",
  ed_note: "ED note",
};

// Tab names a doctor would use; the case id stays in the URL only.
const TAB_NAME: Record<string, string> = { "case-B": "This week", "case-A": "Last week", "case-J": "Sample reports" };
const TAB_ORDER = ["case-B", "case-A", "case-J"];
const tabName = (id: string) => TAB_NAME[id] ?? caseShort(id);

const STATUS: Record<CardStatus, { label: string; dot: string; text?: string }> = {
  waiting: { label: "To review", dot: "bg-primary" },
  needs_review: { label: "To review", dot: "bg-soon", text: "text-soon" },
  approved: { label: "Approved", dot: "bg-ok" },
  edited: { label: "Approved", dot: "bg-ok" },
  rejected: { label: "Declined", dot: "bg-muted-foreground" },
  already_done: { label: "Already scheduled", dot: "bg-muted-foreground" },
};

function CardStatusCell({ card }: { card: ApprovalCard | null }) {
  if (!card) return <span className="text-[12px] text-muted-foreground">No follow-up needed</span>;
  const s = STATUS[card.status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[12px]", s.text)}>
      <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden />
      {s.label}
    </span>
  );
}

export function DocumentsView({
  documents,
  cases,
  patients,
}: {
  documents: ClinicalDocument[];
  cases: CaseInfo[];
  patients: Patient[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { cards } = useStore();
  const [sel, setSel] = useState(-1);

  const caseIds = useMemo(() => {
    const ids = cases.map((c) => c.case_id);
    for (const d of documents) if (!ids.includes(d.case_id)) ids.push(d.case_id);
    const rank = (id: string) => (TAB_ORDER.includes(id) ? TAB_ORDER.indexOf(id) : TAB_ORDER.length);
    return ids.sort((a, b) => rank(a) - rank(b));
  }, [cases, documents]);

  const firstWithDocs = caseIds.find((id) => documents.some((d) => d.case_id === id)) ?? caseIds[0] ?? "";
  const requested = params.get("case");
  const activeCase = requested && caseIds.includes(requested) ? requested : firstWithDocs;
  const openDocId = params.get("doc");

  const setParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v == null) next.delete(k);
      else next.set(k, v);
    }
    const s = next.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  const rows = documents
    .filter((d) => d.case_id === activeCase)
    .sort((a, b) => b.doc_date.localeCompare(a.doc_date) || a.doc_id.localeCompare(b.doc_id));
  const cardFor = (docId: string) => cards.find((c) => c.doc_id === docId) ?? null;
  const patientName = (id: string) => {
    const p = patients.find((x) => x.patient_id === id);
    return p ? `${p.name}, ${p.age}` : id;
  };

  const openDoc = documents.find((d) => d.doc_id === openDocId) ?? null;
  const openCard = openDoc ? cardFor(openDoc.doc_id) : null;

  const focusRow = (i: number) => {
    setSel(i);
    document.querySelector<HTMLElement>(`[data-doc-row="${i}"]`)?.focus();
  };
  const hotkeys: Record<string, () => void> = {
    j: () => rows.length && focusRow(Math.min(rows.length - 1, sel + 1)),
    k: () => rows.length && focusRow(Math.max(0, sel - 1)),
  };
  caseIds.slice(0, 9).forEach((id, i) => {
    hotkeys[String(i + 1)] = () => {
      setSel(-1);
      setParams({ case: id, doc: null });
    };
  });
  useHotkeys(hotkeys, !openDoc);

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="sticky top-0 z-10 flex h-12 items-center gap-3 border-b border-border bg-background/95 px-6 backdrop-blur-sm">
        <h1 className="text-[13px] font-medium">All reports</h1>
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-5">
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Every report Frontpage read from start to finish. Open one to see the exact sentences it found.
        </p>

        {caseIds.length === 0 ? (
          <EmptyState title="No reports yet" body="Reports appear here as soon as they arrive." />
        ) : (
          <>
            <Tabs
              value={activeCase}
              onValueChange={(v) => {
                setSel(-1);
                setParams({ case: String(v), doc: null });
              }}
            >
              <TabsList
                variant="line"
                className="h-8 gap-1 border-b border-border p-0"
                title="Shortcuts: 1–3 switch tabs, j and k move, Enter opens"
              >
                {caseIds.map((id) => {
                  const n = documents.filter((d) => d.case_id === id).length;
                  return (
                    <TabsTrigger key={id} value={id} className="h-8 flex-none px-2.5 text-[12.5px]">
                      {tabName(id)}
                      <span className="text-[11px] text-muted-foreground tabular-nums">{n}</span>
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </Tabs>

            {rows.length === 0 ? (
              <EmptyState title="No reports here yet" body="Pick another tab above." />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[820px] border-collapse text-[12.5px]">
                  <thead>
                    <tr className="h-9 border-b border-border text-left text-[11.5px] text-muted-foreground">
                      <th className="px-3 font-normal">Patient</th>
                      <th className="px-3 font-normal">Report</th>
                      <th className="px-3 font-normal">Date</th>
                      <th className="px-3 font-normal">Ordered for</th>
                      <th className="px-3 font-normal">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((doc, i) => {
                      const card = cardFor(doc.doc_id);
                      const open = () => setParams({ doc: doc.doc_id });
                      return (
                        <tr
                          key={doc.doc_id}
                          data-doc-row={i}
                          tabIndex={0}
                          aria-label={`Open ${doc.title}`}
                          onClick={open}
                          onFocus={() => setSel(i)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") open();
                          }}
                          className={cn(
                            "h-9 cursor-pointer border-b border-border outline-none transition-colors duration-150 last:border-b-0 hover:bg-accent/60 focus-visible:bg-accent focus-visible:shadow-[inset_2px_0_0_var(--primary)]",
                            sel === i && "bg-accent/40",
                          )}
                        >
                          <td className="px-3 font-medium whitespace-nowrap">{patientName(doc.patient_id)}</td>
                          <td className="max-w-72 truncate px-3" title={TYPE_LABEL[doc.doc_type] ?? doc.doc_type}>
                            {doc.title}
                          </td>
                          <td className="px-3 whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatDate(doc.doc_date)}
                          </td>
                          <td className="max-w-64 truncate px-3 text-muted-foreground" title={doc.ordered_for}>
                            {doc.ordered_for}
                          </td>
                          <td className="px-3 whitespace-nowrap">
                            <CardStatusCell card={card} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      <Sheet
        open={!!openDoc}
        onOpenChange={(o) => {
          if (!o) setParams({ doc: null });
        }}
      >
        <SheetContent
          side="right"
          className="w-full gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-3xl [overscroll-behavior:contain]"
        >
          {openDoc && (
            <>
              <SheetHeader className="gap-1 border-b border-border px-5 py-4 pr-12">
                <SheetTitle className="text-[15px] font-medium">{openDoc.title}</SheetTitle>
                <SheetDescription className="flex flex-wrap items-center gap-x-2 text-[12px]">
                  <span>{patientName(openDoc.patient_id)}</span>
                  <span>·</span>
                  <span className="tabular-nums">{formatDate(openDoc.doc_date)}</span>
                  <span>·</span>
                  <span>{TYPE_LABEL[openDoc.doc_type] ?? openDoc.doc_type}</span>
                </SheetDescription>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-[12px]">
                  <span className="text-muted-foreground">Ordered for {openDoc.ordered_for}</span>
                  <span className="ml-auto flex items-center gap-3">
                    <CardStatusCell card={openCard} />
                    {openCard && (
                      <Link
                        href={inboxHref({ caseId: openCard.case_id, cardId: openCard.card_id })}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2.5 outline-none transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 active:translate-y-px"
                      >
                        Review follow-up
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    )}
                  </span>
                </div>
              </SheetHeader>
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                <DocumentViewer doc={openDoc} items={openCard?.items ?? []} />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-lg border border-dashed border-border px-6 py-14 text-center">
      <FileText className="size-4 text-muted-foreground" aria-hidden />
      <p className="text-[13px]">{title}</p>
      <p className="max-w-sm text-[12px] text-muted-foreground">{body}</p>
    </div>
  );
}
