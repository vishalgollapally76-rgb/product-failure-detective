import { describe, expect, it } from "vitest";
import { sanitizeAnalysis, sanitizeTriage, type AlertAnalysis, type MemoryRef } from "@/lib/ai-analysis";
import { batchRisks } from "@/lib/analytics";
import { detectAlerts } from "@/lib/detection";
import { VERIFICATION_LABELS, type Complaint, type Investigation } from "@/lib/domain";
import { complaintMemory, conclusionSentence, investigationMemory } from "@/lib/memory-text";

let n = 0;
function complaint(over: Partial<Complaint>): Complaint {
  n += 1;
  return {
    id: `id-${n}`,
    reference: `CMP-${n}`,
    customer_name: "Test Customer",
    product_name: "Kettle K1",
    batch_id: "K-01",
    category: "Overheating",
    description: "The base gets very hot while boiling water",
    submitted_on: "2026-11-01",
    created_by: null,
    created_at: "2026-11-01T00:00:00Z",
    is_sample: false,
    ai_triage: null,
    memory_synced_at: null,
    ...over,
  };
}

const investigation: Investigation = {
  id: "inv-1",
  reference: "INV-101",
  title: "Hot base on Kettle K1",
  product_name: "Kettle K1",
  category: "Overheating",
  batch_ids: ["K-01"],
  status: "resolved",
  verification: "confirmed_defect",
  solution: "Replaced the thermostat supplier",
  outcome: "No further complaints in eight weeks",
  opened_by: null,
  opened_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-11-20T00:00:00Z",
  closed_at: "2026-11-20T00:00:00Z",
  is_sample: false,
  memory_synced_at: null,
};

const memory = (id: string): MemoryRef => ({
  id,
  text: "INV-101 was a confirmed defect",
  type: "world",
  occurredAt: null,
  documentId: null,
  source: "investigation",
});

const analysis: AlertAnalysis = {
  summary: "Possible overheating pattern",
  explanation: "",
  evidence: [{ point: "Same symptom", complaint_refs: ["CMP-1", "CMP-999"] }],
  batch_connection: "",
  hypotheses: [],
  memory_insight: "A similar case was confirmed before",
  cited_memory_ids: ["m1", "invented"],
  recommended_checks: [],
};

describe("investigation conclusions", () => {
  it("offers confirmed defect, false alarm and unresolved", () => {
    expect(VERIFICATION_LABELS).toEqual({
      unverified: "Unresolved",
      confirmed_defect: "Confirmed defect",
      not_a_defect: "False alarm",
    });
  });
});

describe("what is saved to memory", () => {
  it("remembers a confirmed defect with its corrective action and outcome", () => {
    const item = investigationMemory(investigation, []);
    expect(item.content).toContain("CONFIRMED DEFECT");
    expect(item.content).toContain("Replaced the thermostat supplier");
    expect(item.content).toContain("No further complaints in eight weeks");
    expect(item.document_id).toBe("investigation-INV-101");
    expect(item.tags).toContain("investigation");
  });

  it("remembers a false alarm as a false alarm", () => {
    expect(conclusionSentence("not_a_defect")).toContain("FALSE ALARM");
    expect(conclusionSentence("not_a_defect")).not.toContain("CONFIRMED");
  });

  it("remembers an unresolved investigation as an unverified suspicion, never as confirmed", () => {
    const text = investigationMemory({ ...investigation, verification: "unverified" }, []).content;
    expect(text).toContain("UNRESOLVED");
    expect(text).toContain("not a confirmed defect");
    expect(text).not.toContain("CONFIRMED DEFECT");
  });

  it("marks sample complaints as fictional and real ones as real submissions", () => {
    expect(complaintMemory(complaint({ is_sample: true })).content).toContain("fictional sample record");
    expect(complaintMemory(complaint({ is_sample: true })).tags).toContain("sample");
    expect(complaintMemory(complaint({})).content).toContain("real submission");
    expect(complaintMemory(complaint({})).tags).not.toContain("sample");
  });
});

describe("what is kept from an AI answer", () => {
  it("keeps only memories that were really recalled and complaint references that exist", () => {
    const kept = sanitizeAnalysis(analysis, [memory("m1"), memory("m2")], new Set(["CMP-1"]));
    expect(kept.memories.map((m) => m.id)).toEqual(["m1"]);
    expect(kept.evidence[0]?.complaint_refs).toEqual(["CMP-1"]);
    expect(kept.memory_insight).toBe("A similar case was confirmed before");
  });

  it("drops the memory paragraph when nothing was recalled", () => {
    expect(sanitizeAnalysis(analysis, [], new Set()).memory_insight).toBe("");
    expect(
      sanitizeTriage(
        { summary: "s", related_pattern: "", memory_insight: "Seen before", suggested_action: "", cited_memory_ids: ["x"] },
        [],
      ).memory_insight,
    ).toBe("");
  });
});

describe("high-risk batches", () => {
  it("rates a batch high when it holds three or more complaints and at least 60% of the pattern", () => {
    const alerts = detectAlerts([complaint({}), complaint({}), complaint({}), complaint({ batch_id: "K-02" })]);
    expect(batchRisks(alerts)).toEqual([
      { batchId: "K-01", productName: "Kettle K1", category: "Overheating", count: 3, share: 0.75, level: "high" },
    ]);
  });

  it("rates batches elevated when two share the pattern without one dominating", () => {
    const alerts = detectAlerts([complaint({}), complaint({}), complaint({ batch_id: "K-02" }), complaint({ batch_id: "K-02" })]);
    expect(batchRisks(alerts).map((r) => r.level)).toEqual(["elevated", "elevated"]);
  });

  it("ignores batches with a single complaint", () => {
    const alerts = detectAlerts([complaint({}), complaint({ batch_id: "K-02" }), complaint({ batch_id: "K-03" })]);
    expect(batchRisks(alerts)).toEqual([]);
  });
});
