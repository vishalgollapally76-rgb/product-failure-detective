/**
 * Extension points for the planned Hindsight long-term memory and Groq AI
 * integrations. Nothing here is implemented: these are the contracts the real
 * integrations must satisfy, and the status list the Integrations page shows.
 * Do not add stub implementations that return invented results.
 *
 * Where they plug in:
 * - MemoryProvider.retain: after a complaint, finding or investigation update
 *   is saved (the mutations in src/lib/queries.ts).
 * - MemoryProvider.recall + AnalysisProvider.analyse: inside a server function
 *   (API keys stay on the server) that enriches the rule-based alerts from
 *   src/lib/detection.ts with remembered context.
 */
import type { Complaint, Finding, Investigation } from "../domain";
import type { DefectAlert } from "../detection";

export type MemoryEvent =
  | { type: "complaint_recorded"; complaint: Complaint }
  | { type: "finding_recorded"; investigation: Investigation; finding: Finding }
  | { type: "investigation_updated"; investigation: Investigation };

export interface MemoryRecord {
  id: string;
  text: string;
  occurredAt: string;
  source: "complaint" | "investigation";
  sourceId: string;
}

export interface MemoryProvider {
  retain(event: MemoryEvent): Promise<void>;
  recall(query: { text: string; productName?: string; limit?: number }): Promise<MemoryRecord[]>;
}

export interface AnalysisInput {
  alert: DefectAlert;
  memories: MemoryRecord[];
}

export interface AnalysisResult {
  summary: string;
  /** Hypotheses only. A defect is confirmed solely by an investigation conclusion. */
  hypotheses: string[];
  citedMemoryIds: string[];
}

export interface AnalysisProvider {
  analyse(input: AnalysisInput): Promise<AnalysisResult>;
}

export interface IntegrationStatus {
  id: "rules" | "hindsight" | "groq";
  name: string;
  connected: boolean;
  role: string;
  whenConnected: string;
}

export const INTEGRATIONS: IntegrationStatus[] = [
  {
    id: "rules",
    name: "Rule-based pattern detection",
    connected: true,
    role: "Groups stored complaints by product, issue, batch and wording to raise possible defect alerts.",
    whenConnected: "Active now. Every alert in the app comes from these rules, not from AI.",
  },
  {
    id: "hindsight",
    name: "Hindsight long-term memory",
    connected: false,
    role: "Will remember earlier complaints, findings and outcomes so later analysis can draw on them.",
    whenConnected:
      "New complaints and investigation findings will be retained as memories and recalled when a similar pattern appears.",
  },
  {
    id: "groq",
    name: "Groq AI analysis",
    connected: false,
    role: "Will read an alert together with recalled memories and suggest hypotheses for investigators.",
    whenConnected:
      "Alerts will show an AI-written summary with the memories it relied on. Suggestions stay unverified until an investigation concludes.",
  },
];
