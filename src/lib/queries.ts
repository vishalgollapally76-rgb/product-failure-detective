import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { Complaint, ComplaintInput, Finding, Investigation, InvestigationStatus, Verification } from "./domain";
import { EVIDENCE_BUCKET, evidenceExtension, evidenceFileError, type EvidenceFileLike } from "./evidence";

export type DefectAlertRow = Database["public"]["Tables"]["defect_alerts"]["Row"];

const PAGE = 1000;

function fail(message: string): never {
  throw new Error(message);
}

async function currentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) fail("Your session has ended. Please sign in again.");
  const meta = data.user.user_metadata as Record<string, unknown>;
  const fullName = meta["full_name"] ?? meta["name"];
  const name = typeof fullName === "string" && fullName.trim() ? fullName : (data.user.email ?? "Team member");
  return { id: data.user.id, name };
}

// Detection and analytics run over every stored complaint, so read all pages.
async function fetchComplaints(): Promise<Complaint[]> {
  const rows: Complaint[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("complaints")
      .select("*")
      .eq("is_sample", false)
      .order("submitted_on", { ascending: false })
      .order("id", { ascending: true })
      .range(rows.length, rows.length + PAGE - 1);
    if (error) fail("Complaints could not be loaded.");
    if (!data || data.length === 0) break;
    rows.push(...data);
  }
  return rows;
}

export const complaintsQuery = queryOptions({ queryKey: ["complaints"], queryFn: fetchComplaints });

export const customerComplaintsQuery = queryOptions({
  queryKey: ["customer-complaints"],
  queryFn: async (): Promise<Complaint[]> => {
    const user = await currentUser();
    const { data, error } = await supabase
      .from("complaints")
      .select("*")
      .eq("created_by", user.id)
      .order("submitted_on", { ascending: false })
      .order("id", { ascending: true });
    if (error) fail("Your complaints could not be loaded.");
    return data ?? [];
  },
});

export type ComplaintUpdate = Database["public"]["Tables"]["complaint_updates"]["Row"];

export const customerComplaintUpdatesQuery = queryOptions({
  queryKey: ["customer-complaint-updates"],
  queryFn: async (): Promise<ComplaintUpdate[]> => {
    const { data, error } = await supabase
      .from("complaint_updates")
      .select("*")
      .eq("customer_visible", true)
      .order("created_at", { ascending: false });
    if (error) fail("Your support updates could not be loaded.");
    return data ?? [];
  },
});

export const complaintUpdatesQuery = queryOptions({
  queryKey: ["complaint-updates"],
  queryFn: async (): Promise<ComplaintUpdate[]> => {
    const { data, error } = await supabase
      .from("complaint_updates")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) fail("Complaint updates could not be loaded.");
    return data ?? [];
  },
});

export const investigationsQuery = queryOptions({
  queryKey: ["investigations"],
  queryFn: async (): Promise<Investigation[]> => {
    const { data, error } = await supabase
      .from("investigations")
      .select("*")
      .eq("is_sample", false)
      .order("opened_at", { ascending: false })
      .order("id", { ascending: true });
    if (error) fail("Investigations could not be loaded.");
    return data ?? [];
  },
});

export const findingsQuery = (investigationId: string) =>
  queryOptions({
    queryKey: ["findings", investigationId],
    queryFn: async (): Promise<Finding[]> => {
      const { data, error } = await supabase
        .from("investigation_findings")
        .select("*")
        .eq("investigation_id", investigationId)
        .order("created_at", { ascending: false });
      if (error) fail("Findings could not be loaded.");
      return data ?? [];
    },
  });

/** Stored alerts, each with the AI explanation once one has been written. */
export const defectAlertsQuery = queryOptions({
  queryKey: ["defect-alerts"],
  queryFn: async (): Promise<DefectAlertRow[]> => {
    const { data, error } = await supabase.from("defect_alerts").select("*").order("pattern_key").limit(1000);
    if (error) fail("AI explanations could not be loaded.");
    return data ?? [];
  },
});

export const recentFindingsQuery = queryOptions({
  queryKey: ["findings", "recent"],
  queryFn: async (): Promise<Finding[]> => {
    const { data: investigations, error: investigationError } = await supabase
      .from("investigations")
      .select("id")
      .eq("is_sample", false);
    if (investigationError) fail("Recent findings could not be loaded.");
    const ids = (investigations ?? []).map((item) => item.id);
    if (ids.length === 0) return [];
    const { data, error } = await supabase
      .from("investigation_findings")
      .select("*")
      .in("investigation_id", ids)
      .order("created_at", { ascending: false })
      .limit(8);
    if (error) fail("Recent findings could not be loaded.");
    return data ?? [];
  },
});

/** Known products and batches, offered as suggestions in the complaint form. */
export const catalogQuery = queryOptions({
  queryKey: ["catalog"],
  queryFn: async () => {
    const [products, batches] = await Promise.all([
      supabase.from("products").select("name").eq("is_sample", false).order("name").limit(500),
      supabase.from("batches").select("batch_id, product_name").eq("is_sample", false).order("batch_id").limit(1000),
    ]);
    if (products.error || batches.error) fail("Products and batches could not be loaded.");
    return {
      products: (products.data ?? []).map((p) => p.name),
      batches: (batches.data ?? []).map((b) => ({ batch_id: b.batch_id, product_name: b.product_name })),
    };
  },
});

export async function createComplaint(input: ComplaintInput): Promise<Complaint> {
  const user = await currentUser();
  const { data, error } = await supabase
    .from("complaints")
    .insert({ ...input, created_by: user.id })
    .select()
    .single();
  if (error || !data) fail("The complaint could not be saved. Please try again.");
  return data;
}

export type ComplaintEvidence = Database["public"]["Tables"]["complaint_evidence"]["Row"];

/** Uploads evidence only after confirming that the signed-in customer owns the complaint. */
export async function uploadComplaintEvidence(complaintId: string, files: File[]): Promise<ComplaintEvidence[]> {
  if (files.length === 0) return [];
  const user = await currentUser();
  const { data: complaint, error: complaintError } = await supabase
    .from("complaints")
    .select("id")
    .eq("id", complaintId)
    .eq("created_by", user.id)
    .maybeSingle();
  if (complaintError || !complaint) fail("You can attach evidence only to your own complaint.");

  const uploadedPaths: string[] = [];
  const metadata: Database["public"]["Tables"]["complaint_evidence"]["Insert"][] = [];
  try {
    for (const file of files) {
      const problem = evidenceFileError(file as EvidenceFileLike);
      const extension = evidenceExtension(file.type);
      if (problem || !extension) throw new Error(problem ?? "This file type is not supported.");
      const storagePath = `${user.id}/${complaintId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from(EVIDENCE_BUCKET).upload(storagePath, file, {
        contentType: file.type,
        upsert: false,
      });
      if (uploadError) throw new Error(`Could not upload ${file.name}: ${uploadError.message}`);
      uploadedPaths.push(storagePath);
      metadata.push({
        complaint_id: complaintId,
        uploader_id: user.id,
        storage_path: storagePath,
        original_filename: file.name,
        mime_type: file.type,
        file_size: file.size,
      });
    }
    const { data, error } = await supabase.from("complaint_evidence").insert(metadata).select("*");
    if (error || !data) throw new Error(error?.message ?? "Evidence details could not be saved.");
    return data;
  } catch (error) {
    if (uploadedPaths.length) await supabase.storage.from(EVIDENCE_BUCKET).remove(uploadedPaths);
    throw error;
  }
}

export async function openInvestigation(input: {
  title: string;
  product_name: string;
  category: string;
  batch_ids: string[];
}): Promise<Investigation> {
  const user = await currentUser();
  const { data, error } = await supabase
    .from("investigations")
    .insert({ ...input, opened_by: user.id })
    .select()
    .single();
  if (error || !data) fail("The investigation could not be opened. Please try again.");
  return data;
}

export async function updateInvestigation(input: {
  id: string;
  status?: InvestigationStatus;
  verification?: Verification;
  solution?: string;
  outcome?: string;
}): Promise<Investigation> {
  const { id, ...changes } = input;
  const now = new Date().toISOString();
  const closing = changes.status === "resolved" || changes.status === "closed";
  const { data, error } = await supabase
    .from("investigations")
    .update({
      ...changes,
      updated_at: now,
      ...(changes.status ? { closed_at: closing ? now : null } : {}),
    })
    .eq("id", id)
    .select()
    .single();
  if (error || !data) fail("The investigation could not be updated. Please try again.");
  return data;
}

export async function createComplaintUpdate(input: {
  complaint_id: string;
  update_type: "under_review" | "more_information" | "in_progress" | "resolved" | "general";
  message: string;
  customer_visible: boolean;
}): Promise<ComplaintUpdate> {
  const user = await currentUser();
  const { data, error } = await supabase
    .from("complaint_updates")
    .insert({ ...input, author_id: user.id })
    .select()
    .single();
  if (error || !data) fail("The customer update could not be saved. Please try again.");
  return data;
}

export async function addFinding(input: { investigation_id: string; note: string }): Promise<Finding> {
  const user = await currentUser();
  const { data, error } = await supabase
    .from("investigation_findings")
    .insert({ ...input, author_name: user.name, created_by: user.id })
    .select()
    .single();
  if (error || !data) fail("The finding could not be saved. Please try again.");
  return data;
}
