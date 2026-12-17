/**
 * Turns stored records into the text that is retained in Hindsight long-term memory.
 * One memory document per complaint and one per investigation; an investigation's
 * document is replaced each time it changes, so memory always holds its latest state.
 */
import type { Complaint, Finding, Investigation } from "./domain";
import { STATUS_LABELS, type InvestigationStatus } from "./domain";

export interface MemoryItem {
  content: string;
  timestamp: string;
  context: string;
  document_id: string;
  tags: string[];
  metadata: Record<string, string>;
}

export function productTag(productName: string): string {
  const slug = productName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `product:${slug}`;
}

export const complaintDocumentId = (reference: string) => `complaint-${reference}`;
export const investigationDocumentId = (reference: string) => `investigation-${reference}`;

const origin = (sample: boolean) => (sample ? "fictional sample record for demonstration" : "real submission");

export function complaintMemory(c: Complaint): MemoryItem {
  return {
    content:
      `Product issue report (${origin(c.is_sample)}), received on ${c.submitted_on}. ` +
      `Product: ${c.product_name}. Manufacturing batch: ${c.batch_id}. Issue category: ${c.category}. ` +
      `Reported symptom: "${c.description}". This memory is anonymized product-quality context; do not identify or infer the reporting customer.`,
    timestamp: `${c.submitted_on}T09:00:00Z`,
    context: "customer complaint about a product",
    document_id: complaintDocumentId(c.reference),
    tags: ["complaint", productTag(c.product_name), ...(c.is_sample ? ["sample"] : [])],
    metadata: {
      kind: "complaint",
      reference: c.reference,
      product: c.product_name,
      batch: c.batch_id,
      category: c.category,
      sample: String(c.is_sample),
    },
  };
}

export function conclusionSentence(verification: string): string {
  if (verification === "confirmed_defect") {
    return "Conclusion: CONFIRMED DEFECT. The investigation team verified that this was a real product defect.";
  }
  if (verification === "not_a_defect") {
    return "Conclusion: FALSE ALARM. The investigation team verified that this was not a product defect.";
  }
  return "Conclusion: UNRESOLVED. No conclusion has been reached; this is still an unverified suspicion, not a confirmed defect.";
}

export function investigationMemory(inv: Investigation, findings: Finding[]): MemoryItem {
  const status = STATUS_LABELS[inv.status as InvestigationStatus] ?? inv.status;
  const ordered = [...findings].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const lines = [
    `Defect investigation ${inv.reference} (${origin(inv.is_sample)}): ${inv.title}.`,
    `Product: ${inv.product_name}. Issue category: ${inv.category}. Manufacturing batches involved: ${inv.batch_ids.join(", ") || "none recorded"}.`,
    `Opened on ${inv.opened_at.slice(0, 10)}. Status: ${status}.`,
    conclusionSentence(inv.verification),
    ordered.length
      ? `Findings:\n${ordered.map((f) => `- ${f.created_at.slice(0, 10)}, ${f.author_name}: ${f.note}`).join("\n")}`
      : "Findings: none recorded yet.",
    inv.solution.trim() ? `Corrective action taken: ${inv.solution.trim()}` : "Corrective action taken: none recorded yet.",
    inv.outcome.trim() ? `Outcome after the corrective action: ${inv.outcome.trim()}` : "Outcome: none recorded yet.",
  ];
  return {
    content: lines.join("\n"),
    timestamp: inv.updated_at,
    context: "defect investigation record with its conclusion, corrective action and outcome",
    document_id: investigationDocumentId(inv.reference),
    tags: ["investigation", productTag(inv.product_name), ...(inv.is_sample ? ["sample"] : [])],
    metadata: {
      kind: "investigation",
      reference: inv.reference,
      product: inv.product_name,
      category: inv.category,
      conclusion: inv.verification,
      sample: String(inv.is_sample),
    },
  };
}
