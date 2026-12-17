/**
 * Contracts for the two external services and the descriptions the Integrations
 * page shows. The real implementations are hindsight.server.ts (long-term memory)
 * and groq.server.ts (AI analysis); both run only inside server functions so the
 * credentials never reach the browser. Whether each one is really connected is
 * checked live by getIntegrationStatus, never hard-coded here.
 */
import type { MemoryRef } from "../ai-analysis";
import type { MemoryItem } from "../memory-text";

export interface MemoryProvider {
  /** Store or replace memory documents. */
  retain(items: MemoryItem[]): Promise<void>;
  /** Find memories relevant to a question, limited to records carrying one of the tags. */
  recall(query: string, tags: string[]): Promise<MemoryRef[]>;
  /** Ask memory a question and get an answer with the memories it relied on. */
  reflect(query: string): Promise<{ text: string; sources: MemoryRef[] }>;
}

export interface AnalysisProvider {
  /** One JSON answer from the model, validated by the caller. */
  completeJson(system: string, user: string): Promise<unknown>;
  /** Analyse one image URL or base64 data URL and return a structured answer. */
  analyseImage(image: string, prompt: string): Promise<unknown>;
}

export type IntegrationId = "rules" | "hindsight" | "groq";

export interface IntegrationInfo {
  id: IntegrationId;
  name: string;
  role: string;
  detail: string;
}

export const INTEGRATIONS: IntegrationInfo[] = [
  {
    id: "rules",
    name: "Rule-based pattern detection",
    role: "Groups stored complaints by product, issue, batch and wording to raise possible defect alerts.",
    detail: "Always on. It decides which alerts exist; the AI only explains them.",
  },
  {
    id: "hindsight",
    name: "Hindsight long-term memory",
    role: "Remembers every complaint and every investigation with its conclusion, corrective action and outcome.",
    detail:
      "Recalled when a new complaint arrives and when an alert is analysed, so earlier confirmed defects, false alarms and fixes shape the analysis.",
  },
  {
    id: "groq",
    name: "Groq AI analysis",
    role: "Reads complaints, fills in the complaint form from free text and explains each alert using recalled memories.",
    detail: "Its output is always a hypothesis. Only an investigation conclusion can confirm a defect.",
  },
];
