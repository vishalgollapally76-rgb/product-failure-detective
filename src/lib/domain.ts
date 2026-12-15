import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export type Complaint = Database["public"]["Tables"]["complaints"]["Row"];
export type Investigation = Database["public"]["Tables"]["investigations"]["Row"];
export type Finding = Database["public"]["Tables"]["investigation_findings"]["Row"];

export const CATEGORIES = [
  "Overheating",
  "Leakage",
  "Electrical fault",
  "Battery / charging",
  "Mechanical failure",
  "Software / firmware",
  "Packaging / cosmetic",
  "Other",
] as const;

export const STATUSES = ["open", "in_progress", "resolved", "closed"] as const;
export type InvestigationStatus = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<InvestigationStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

export const VERIFICATIONS = ["unverified", "confirmed_defect", "not_a_defect"] as const;
export type Verification = (typeof VERIFICATIONS)[number];
export const VERIFICATION_LABELS: Record<Verification, string> = {
  unverified: "Unresolved",
  confirmed_defect: "Confirmed defect",
  not_a_defect: "False alarm",
};

export function isActiveStatus(status: string): boolean {
  return status === "open" || status === "in_progress";
}

export function todayISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export const complaintSchema = z.object({
  customer_name: z.string().trim().min(2, "Enter the customer's name").max(100, "Keep it under 100 characters"),
  product_name: z.string().trim().min(2, "Enter the product name").max(100, "Keep it under 100 characters"),
  batch_id: z
    .string()
    .trim()
    .min(2, "Enter the batch ID")
    .max(40, "Keep it under 40 characters")
    .regex(/^[A-Za-z0-9][A-Za-z0-9\-_/.]*$/, "Use letters, numbers and dashes only"),
  category: z.enum(CATEGORIES, { message: "Choose an issue category" }),
  description: z
    .string()
    .trim()
    .min(10, "Describe the issue in at least 10 characters")
    .max(2000, "Keep it under 2000 characters"),
  submitted_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date")
    .refine((d) => d <= todayISO(), "The date cannot be in the future"),
});
export type ComplaintInput = z.infer<typeof complaintSchema>;

export const findingSchema = z.object({
  note: z.string().trim().min(3, "Write the finding first").max(4000, "Keep it under 4000 characters"),
});

/**
 * Rules for changing an investigation's conclusion. A pattern may only be
 * marked as a confirmed defect (or ruled out) once at least one finding is on record.
 */
export function verificationError(next: Verification, findingsCount: number): string | null {
  if (next !== "unverified" && findingsCount < 1) {
    return "Record at least one investigation finding before reaching a conclusion.";
  }
  return null;
}

/** An investigation can only be resolved once a solution or outcome is written down. */
export function statusError(next: InvestigationStatus, solution: string, outcome: string): string | null {
  if (next === "resolved" && solution.trim() === "" && outcome.trim() === "") {
    return "Record a corrective action or outcome before marking this investigation as resolved.";
  }
  return null;
}
