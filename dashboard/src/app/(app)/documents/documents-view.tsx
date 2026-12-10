"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, FileText } from "lucide-react";
import { DocumentViewer } from "@/components/document/document-viewer";
import { Kbd } from "@/components/ui/kbd";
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

const STATUS: Record<CardStatus, { label: string; dot: string; text?: string }> = {
  waiting: { label: "Waiting for doctor", dot: "bg-primary" },
  needs_review: { label: "Needs review", dot: "bg-soon", text: "text-soon" },
  approved: { label: "Approved", dot: "bg-ok" },
  edited: { label: "Approved with edit", dot: "bg-ok" },
  rejected: { label: "Rejected", dot: "bg-muted-foreground" },
  already_done: { label: "Already ordered", dot: "bg-muted-foreground" },
};

function CardStatusCell({ card }: { card: ApprovalCard | null }) {
  if (!card) return <span className="text-[12px] text-muted-foreground/70 italic">No follow-up</span>;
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
    return ids;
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
        <h1 className="text-[13px] font-medium">Documents</h1>
        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{documents.length} total</span>
        <span className="ml-auto hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
          <Kbd>1</Kbd>–<Kbd>{Math.min(9, Math.max(1, caseIds.length))}</Kbd> case <Kbd>j</Kbd>
          <Kbd>k</Kbd> move <Kbd>↵</Kbd> open
        </span>
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-5">
        <p className="text-[12px] text-muted-foreground">
          Every document the agent read in full, by case. Open one to see the exact passages it quoted.
        </p>

        {caseIds.length === 0 ? (
          <EmptyState title="No cases loaded" body="Documents appear here once a case is loaded into Frontpage." />
        ) : (
          <>
            <Tabs
              value={activeCase}
              onValueChange={(v) => {
                setSel(-1);
                setParams({ case: String(v), doc: null });
              }}
            >
              <TabsList variant="line" className="h-8 gap-1 border-b border-border p-0">
                {caseIds.map((id) => {
                  const n = documents.filter((d) => d.case_id === id).length;
                  return (
                    <TabsTrigger key={id} value={id} className="h-8 flex-none px-2.5 text-[12px]">
                      {caseShort(id)}
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{n}</span>
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </Tabs>
            <p className="text-[11px] text-muted-foreground">
              {cases.find((c) => c.case_id === activeCase)?.description}
            </p>

            {rows.length === 0 ? (
              <EmptyState
                title={`No documents in ${caseShort(activeCase)}`}
                body="This case has no documents yet. Pick another case above."
              />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[820px] border-collapse text-[12px]">
                  <thead>
                    <tr className="h-8 border-b border-border text-left text-[11px] text-muted-foreground">
                      <th className="w-24 px-3 font-normal">ID</th>
                      <th className="px-3 font-normal">Document</th>
                      <th className="px-3 font-normal">Type</th>
                      <th className="px-3 font-normal">Patient</th>
                      <th className="px-3 font-normal">Date</th>
                      <th className="px-3 font-normal">Ordered for</th>
                      <th className="px-3 font-normal">Card</th>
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
                          <td className="px-3 font-mono text-muted-foreground tabular-nums">{doc.doc_id}</td>
                          <td className="max-w-64 truncate px-3 font-medium">{doc.title}</td>
                          <td className="px-3 text-muted-foreground">{TYPE_LABEL[doc.doc_type] ?? doc.doc_type}</td>
                          <td className="px-3 whitespace-nowrap">{patientName(doc.patient_id)}</td>
                          <td className="px-3 font-mono whitespace-nowrap text-muted-foreground tabular-nums">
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
                  <span className="font-mono tabular-nums">{openDoc.doc_id}</span>
                  <span>·</span>
                  <span>{patientName(openDoc.patient_id)}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">{formatDate(openDoc.doc_date)}</span>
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
                        Open card <span className="font-mono tabular-nums">{openCard.card_id}</span>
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
