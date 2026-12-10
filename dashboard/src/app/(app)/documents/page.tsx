"use client";

// Reads documents through src/lib/data.ts; subscribing to the store re-renders it when live Sim data arrives.
import { Suspense } from "react";
import { getCases, getDocuments, getPatient } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { Patient } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { DocumentsView } from "./documents-view";

export default function DocumentsPage() {
  useStore();
  const documents = getDocuments();
  const patients = [...new Set(documents.map((d) => d.patient_id))]
    .map((id) => getPatient(id))
    .filter((p): p is Patient => p !== null);
  return (
    <Suspense fallback={<DocumentsSkeleton />}>
      <DocumentsView documents={documents} cases={getCases()} patients={patients} />
    </Suspense>
  );
}

function DocumentsSkeleton() {
  return (
    <div className="flex-1 overflow-hidden" aria-busy="true" aria-label="Loading documents">
      <div className="flex h-12 items-center border-b border-border px-6">
        <Skeleton className="h-3.5 w-24" />
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-5">
        <Skeleton className="h-3 w-80" />
        <Skeleton className="h-8 w-48" />
        <div className="rounded-lg border border-border">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex h-9 items-center gap-6 border-b border-border px-3 last:border-b-0">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-48" />
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
