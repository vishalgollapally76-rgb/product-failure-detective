import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Complaint, ComplaintInput, Finding, Investigation, InvestigationStatus, Verification } from "./domain";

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

export const investigationsQuery = queryOptions({
  queryKey: ["investigations"],
  queryFn: async (): Promise<Investigation[]> => {
    const { data, error } = await supabase
      .from("investigations")
      .select("*")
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
