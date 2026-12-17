/**
 * Shapes of what the AI (Groq) and long-term memory (Hindsight) return, plus the
 * checks applied before anything is stored or shown. Safe to import in the browser.
 */
import { z } from "zod";
import { CATEGORIES } from "./domain";

export const memoryRefSchema = z.object({
  id: z.string(),
  text: z.string(),
  type: z.string().nullable(),
  occurredAt: z.string().nullable(),
  documentId: z.string().nullable(),
  source: z.enum(["complaint", "investigation", "other"]),
});
export type MemoryRef = z.infer<typeof memoryRefSchema>;

/** used: memories were recalled; empty: memory answered with nothing relevant. */
export const memoryStatusSchema = z.enum(["used", "empty", "failed", "not_connected"]);
export type MemoryStatus = z.infer<typeof memoryStatusSchema>;

const text = z.string().trim().catch("");
const list = z.array(z.string().trim().min(1)).catch([]);

export const alertAnalysisSchema = z.object({
  summary: text,
  explanation: text,
  evidence: z
    .array(z.object({ point: z.string().trim().min(1), complaint_refs: list }))
    .catch([]),
  batch_connection: text,
  hypotheses: list,
  memory_insight: text,
  cited_memory_ids: list,
  recommended_checks: list,
});
export type AlertAnalysis = z.infer<typeof alertAnalysisSchema>;

export const storedAnalysisSchema = alertAnalysisSchema.omit({ cited_memory_ids: true }).extend({
  model: z.string(),
  memories: z.array(memoryRefSchema),
  memory_status: memoryStatusSchema,
  recalled_count: z.number(),
});
export type StoredAnalysis = z.infer<typeof storedAnalysisSchema>;

export const triageSchema = z.object({
  summary: text,
  related_pattern: text,
  memory_insight: text,
  suggested_action: text,
  cited_memory_ids: list,
});
export type Triage = z.infer<typeof triageSchema>;

export const storedTriageSchema = triageSchema.omit({ cited_memory_ids: true }).extend({
  model: z.string().nullable(),
  memories: z.array(memoryRefSchema),
  memory_status: memoryStatusSchema,
  recalled_count: z.number(),
  created_at: z.string(),
});
export type StoredTriage = z.infer<typeof storedTriageSchema>;

export const extractionSchema = z.object({
  customer_name: text,
  product_name: text,
  batch_id: text,
  category: z.enum(CATEGORIES).or(z.literal("")).catch(""),
  description: text,
});
export type Extraction = z.infer<typeof extractionSchema>;

export const visualInspectionSchema = z.object({
  observations: list,
  likely_issue: text,
  affected_component: text,
  visual_severity: z.enum(["low", "moderate", "high", "unclear"]).catch("unclear"),
  limitations: text,
  recommended_checks: list,
});
export type VisualInspection = z.infer<typeof visualInspectionSchema>;

export function parseStoredAnalysis(value: unknown): StoredAnalysis | null {
  const parsed = storedAnalysisSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function parseStoredTriage(value: unknown): StoredTriage | null {
  const parsed = storedTriageSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Keep only memories that were really recalled; without any, no memory claim survives. */
export function citedMemories(citedIds: string[], recalled: MemoryRef[]): MemoryRef[] {
  const wanted = new Set(citedIds);
  return recalled.filter((m) => wanted.has(m.id));
}

/**
 * What may be stored from the model's answer about an alert: complaint references
 * must exist in the alert, cited memories must have been recalled, and the memory
 * paragraph is dropped when it cites nothing that was recalled.
 */
export function sanitizeAnalysis(
  raw: AlertAnalysis,
  recalled: MemoryRef[],
  complaintRefs: Set<string>,
): Omit<StoredAnalysis, "model" | "memory_status" | "recalled_count"> {
  const memories = citedMemories(raw.cited_memory_ids, recalled);
  const { cited_memory_ids: _ids, ...rest } = raw;
  return {
    ...rest,
    evidence: raw.evidence.map((e) => ({ point: e.point, complaint_refs: e.complaint_refs.filter((r) => complaintRefs.has(r)) })),
    memory_insight: memories.length > 0 ? raw.memory_insight : "",
    memories,
  };
}

export function sanitizeTriage(raw: Triage, recalled: MemoryRef[]) {
  const memories = citedMemories(raw.cited_memory_ids, recalled);
  const { cited_memory_ids: _ids, ...rest } = raw;
  return { ...rest, memory_insight: memories.length > 0 ? raw.memory_insight : "", memories };
}
