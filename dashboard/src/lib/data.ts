// The only place screens read data from. It serves the sample data in src/data/fixtures.ts until the store
// loads the live Sim tables (docs/contract.md) through /api/fp/data and calls setLiveData. Names and return
// types never change, so no component needs to know which source is active.
import * as fx from "@/data/fixtures";
import type { ApprovalCard, CaseInfo, ClinicalDocument, ExistingOrder, Label, Patient, Rule, Run } from "@/lib/types";

export interface Dataset {
  cases: CaseInfo[];
  patients: Patient[];
  documents: ClinicalDocument[];
  orders: ExistingOrder[];
  cards: ApprovalCard[];
  runs: Run[];
  rules: Rule[];
  labels?: Label[];
}

// Held on globalThis so every copy of this module in the browser sees the same source.
const holder = globalThis as typeof globalThis & { __frontpageData?: Dataset };
const src = (): Dataset => holder.__frontpageData ?? fx;
export function setLiveData(data: Dataset | null) {
  holder.__frontpageData = data ?? undefined;
}

export const getCases = () => src().cases;
export const getCards = (): ApprovalCard[] => src().cards;
export const getCard = (id: string) => src().cards.find((c) => c.card_id === id) ?? null;
export const getDocument = (id: string): ClinicalDocument | null =>
  src().documents.find((d) => d.doc_id === id) ?? null;
export const getDocuments = (caseId?: string) =>
  caseId ? src().documents.filter((d) => d.case_id === caseId) : src().documents;
export const getPatient = (id: string): Patient | null =>
  src().patients.find((p) => p.patient_id === id) ?? null;
export const getOrders = (patientId?: string) =>
  patientId ? src().orders.filter((o) => o.patient_id === patientId) : src().orders;
export const getRuns = (): Run[] => src().runs;
export const getRun = (id: string) => src().runs.find((r) => r.run_id === id) ?? null;
export const getRules = (): Rule[] => src().rules;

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
