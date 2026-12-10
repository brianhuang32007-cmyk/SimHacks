// The only place screens read data from. Today it serves the sample data in src/data/fixtures.ts.
// To connect the backend, replace these functions with calls to Sim (tables in docs/contract.md);
// keep the names and return types so no component changes.
import * as fx from "@/data/fixtures";
import type { ApprovalCard, ClinicalDocument, Patient, Rule, Run } from "@/lib/types";

export const getCases = () => fx.cases;
export const getCards = (): ApprovalCard[] => fx.cards;
export const getCard = (id: string) => fx.cards.find((c) => c.card_id === id) ?? null;
export const getDocument = (id: string): ClinicalDocument | null =>
  fx.documents.find((d) => d.doc_id === id) ?? null;
export const getDocuments = (caseId?: string) =>
  caseId ? fx.documents.filter((d) => d.case_id === caseId) : fx.documents;
export const getPatient = (id: string): Patient | null =>
  fx.patients.find((p) => p.patient_id === id) ?? null;
export const getOrders = (patientId?: string) =>
  patientId ? fx.orders.filter((o) => o.patient_id === patientId) : fx.orders;
export const getRuns = (): Run[] => fx.runs;
export const getRun = (id: string) => fx.runs.find((r) => r.run_id === id) ?? null;
export const getRules = (): Rule[] => fx.rules;

// Splits a document into sections the same way the backend does: a section starts on a line that
// begins with an ALL CAPS heading followed by a colon.
export interface Section {
  name: string;
  start: number; // character offset of the heading in the full text
  end: number;
  text: string;
}

export function splitSections(text: string): Section[] {
  const heading = /^([A-Z][A-Z /&-]{2,}):/gm;
  const marks: { name: string; start: number }[] = [{ name: "HEADER", start: 0 }];
  for (const m of text.matchAll(heading)) marks.push({ name: m[1].trim(), start: m.index ?? 0 });
  return marks.map((mark, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].start : text.length;
    return { name: mark.name, start: mark.start, end, text: text.slice(mark.start, end) };
  });
}
