/**
 * Server-side orchestration of memory (Hindsight) and AI analysis (Groq).
 * Reads run as the signed-in user; the AI and memory columns are written with the
 * service client because browsers are not allowed to set them.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  alertAnalysisSchema,
  extractionSchema,
  sanitizeAnalysis,
  sanitizeTriage,
  triageSchema,
  visualInspectionSchema,
  type Extraction,
  type MemoryRef,
  type MemoryStatus,
  type StoredAnalysis,
  type StoredTriage,
} from "./ai-analysis";
import { detectAlerts, linkedInvestigation, patternKey, type DefectAlert } from "./detection";
import { CATEGORIES, type Complaint, type Finding, type Investigation } from "./domain";
import { groq, GROQ_MODEL, GROQ_VISION_MODEL, pingGroq } from "./integrations/groq.server";
import { ensureBank, hindsight, pingHindsight } from "./integrations/hindsight.server";
import { isConfigured, type Service } from "./integrations/http.server";
import { complaintDocumentId, complaintMemory, investigationMemory, type MemoryItem } from "./memory-text";
import { getSampleFailureImage } from "./visual-inspection";
import { EVIDENCE_BUCKET, isEvidenceImage, relevanceSchema, sanitizeRelevance, type StoredRelevance } from "./evidence";

type Db = SupabaseClient<Database>;

const NO_CONFIRMATION_RULES = `Rules you must follow:
- You only suggest possibilities. Never state or imply that the pattern or complaint in front of you is a confirmed defect: only a human investigation can confirm one. Use wording such as "possible", "may" and "suggests".
- You may report that an EARLIER investigation in MEMORIES ended as a confirmed defect or a false alarm, because that is a recorded fact. Say which investigation.
- Use only the complaints, evidence and MEMORIES provided. Never invent complaints, reference numbers, batches, test results or memories.
- If MEMORIES is empty, "memory_insight" must be an empty string and "cited_memory_ids" an empty array.
- Write plain English for people who are not engineers. Be brief and specific.
- Customer-facing wording must describe only anonymized product-level intelligence: product, issue category, recurring symptom, batch-level pattern where relevant, and verified investigation outcomes.
- Never say or imply that another customer, a different person, or other customers reported the same problem. Never mention customer names, individual complaint counts, or another person's complaint history in customer-facing wording.
- Prefer wording such as "A recurring overheating pattern has been noted for this product" or "This issue resembles a previously observed product-level pattern." Do not claim a pattern exists unless the supplied records support it.
- Never include internal complaint references (for example CMP-1042), investigation references, Hindsight memory IDs, database IDs or technical record identifiers in customer-facing wording.
- Do not list raw memory documents or repeat their identifiers. Explain the useful product-level insight in one or two simple sentences.
- Answer with one JSON object only.`;

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.name === "ProviderError" ? error.message : fallback;
}

/** Staff-only work: stops callers who are not administrators. Checked as the signed-in user. */
export async function requireAdmin(db: Db, userId: string): Promise<void> {
  const { data, error } = await db.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) throw new Error("Only administrators can do this.");
}

export type VisualInspectionInput = {
  sampleId?: string;
  imageDataUrl?: string;
  productContext?: string;
  issueContext?: string;
};

export type VisualInspectionOutcome =
  | { ok: true; model: string; sourceLabel: string; attribution?: string; analysis: ReturnType<typeof visualInspectionSchema.parse> }
  | { ok: false; error: string };

/** Runs a real Groq vision request. Images and results are intentionally not persisted. */
export async function analyseProductImage(input: VisualInspectionInput): Promise<VisualInspectionOutcome> {
  if (!isConfigured("groq")) return { ok: false, error: "Groq is not connected. Add the Groq API key in Integrations and try again." };
  const sample = input.sampleId ? getSampleFailureImage(input.sampleId) : undefined;
  const image = sample?.imageUrl ?? input.imageDataUrl;
  if (!image) return { ok: false, error: "Choose a valid sample image or upload a photograph." };

  const prompt = `You are the visual screening assistant for Product Failure Detective. Inspect the supplied product photograph and return exactly one JSON object.
Rules:
- Report only visible details. Do not invent damage, labels, temperatures, measurements, or test results.
- Separate direct visual observations from possible interpretations. If the image is unclear, say so.
- Never infer that the customer caused the damage or that a manufacturing defect is confirmed.
- A photograph cannot verify purchase, product identity, serial number, manufacturing batch, image authenticity, internal condition, or root cause unless these are genuinely visible; do not claim it does.
- Do not provide a numerical confidence percentage. Use "unclear" for visual severity when the image does not support a judgment.
- Recommend safe, non-invasive checks and professional inspection where appropriate.
Context product/model: ${input.productContext?.trim() || "Not provided"}.
Reported issue: ${input.issueContext?.trim() || "Not provided"}.
JSON keys:
"observations" (array of concise, directly visible details),
"likely_issue" (carefully qualified possible visible issue, or empty string),
"affected_component" (visible component, or empty string),
"visual_severity" (one of low, moderate, high, unclear),
"limitations" (what this specific image cannot establish),
"recommended_checks" (array of practical, non-invasive follow-up checks).`;
  try {
    const analysis = visualInspectionSchema.parse(await groq.analyseImage(image, prompt));
    return {
      ok: true,
      model: GROQ_VISION_MODEL,
      sourceLabel: sample ? "Public-domain demonstration photograph" : "Uploaded photograph",
      ...(sample ? { attribution: sample.attribution } : {}),
      analysis,
    };
  } catch (error) {
    console.error("Groq visual inspection failed:", error);
    return { ok: false, error: message(error, "Groq could not analyse this image. Try a clearer JPG, PNG or WEBP photograph.") };
  }
}

/** Screen an uploaded complaint photo. The signed-in customer must own its complaint. */
export async function analyseComplaintEvidence(
  db: Db,
  userId: string,
  input: { complaintId: string; evidenceId: string },
): Promise<{ ok: true; result: StoredRelevance } | { ok: false; error: string }> {
  if (!isConfigured("groq")) return { ok: false, error: "Groq is not connected, so this photo will be reviewed by the quality team." };
  const { data: complaint, error: complaintError } = await db
    .from("complaints")
    .select("id, created_by, product_name, category, description")
    .eq("id", input.complaintId)
    .maybeSingle();
  if (complaintError || !complaint || complaint.created_by !== userId) {
    return { ok: false, error: "The complaint could not be verified for this evidence." };
  }
  const { data: evidence, error: evidenceError } = await supabaseAdmin
    .from("complaint_evidence")
    .select("*")
    .eq("id", input.evidenceId)
    .eq("complaint_id", input.complaintId)
    .maybeSingle();
  if (evidenceError || !evidence) return { ok: false, error: "The uploaded evidence could not be found." };
  if (!isEvidenceImage(evidence.mime_type)) return { ok: false, error: "Video evidence is saved for manual review; automatic image screening is not available for videos." };

  try {
    const { data: signed, error: signedError } = await supabaseAdmin.storage
      .from(EVIDENCE_BUCKET)
      .createSignedUrl(evidence.storage_path, 120);
    if (signedError || !signed?.signedUrl) throw new Error("The private evidence image could not be opened for analysis.");
    const raw = await groq.analyseImage(signed.signedUrl, `You are screening a photo attached to a customer product complaint. Decide only whether the visible subject appears relevant to the selected product and reported issue.
Product: ${complaint.product_name}
Issue category: ${complaint.category}
Customer description: ${complaint.description}
Return JSON keys: relevance (relevant, possibly_relevant, unrelated, uncertain), observed_product (short description of what is visibly shown), visible_observations (array of visible facts only), reason (brief explanation of relevance), suggested_action (accept_for_review, request_clearer_image, flag_for_admin_review).
Rules: A photo cannot prove purchase, ownership, authenticity, product identity, manufacturing batch, or that a defect exists. Do not accuse the customer or call the complaint false. If the photo is unrelated or unclear, say so politely and route it for human review. Do not infer details that are not visible.`);
    const checked = sanitizeRelevance(relevanceSchema.parse(raw));
    const result: StoredRelevance = { ...checked, model: GROQ_VISION_MODEL, checked_at: new Date().toISOString() };
    const { error: saveError } = await supabaseAdmin
      .from("complaint_evidence")
      .update({ ai_relevance: result as unknown as Json })
      .eq("id", evidence.id);
    if (saveError) throw new Error("The photo analysis was completed but its result could not be saved.");
    return { ok: true, result };
  } catch (error) {
    console.error("Complaint evidence screening failed:", error);
    return { ok: false, error: message(error, "Groq could not screen this photo. The quality team can review it manually.") };
  }
}

async function allComplaints(db: Db): Promise<Complaint[]> {
  const rows: Complaint[] = [];
  for (;;) {
    const { data, error } = await db
      .from("complaints")
      .select("*")
      .order("submitted_on", { ascending: false })
      .order("id", { ascending: true })
      .range(rows.length, rows.length + 999);
    if (error) throw new Error("Complaints could not be loaded.");
    if (!data || data.length === 0) break;
    rows.push(...data);
  }
  return rows;
}

function memoryBlock(memories: MemoryRef[]): string {
  if (memories.length === 0) return "MEMORIES: (empty)";
  return `MEMORIES (recalled from long-term memory):\n${memories
    .map((m) => `- id=${m.id} | from ${m.source} record${m.occurredAt ? ` | ${m.occurredAt.slice(0, 10)}` : ""} | ${m.text}`)
    .join("\n")}`;
}

function dedupe(memories: MemoryRef[]): MemoryRef[] {
  const seen = new Set<string>();
  return memories.filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
}

async function recallFor(
  complaintQuery: string,
  investigationQuery: string,
  exclude: Set<string>,
): Promise<{ status: MemoryStatus; memories: MemoryRef[]; error?: string }> {
  if (!isConfigured("hindsight")) return { status: "not_connected", memories: [] };
  try {
    // Provision/configure the bank before any first-use recall. Otherwise a fresh
    // workspace can fail recall and then fail to retain its first complaint.
    await ensureBank();
    const [complaints, investigations] = await Promise.all([
      hindsight.recall(complaintQuery, ["complaint"]),
      hindsight.recall(investigationQuery, ["investigation"]),
    ]);
    const memories = dedupe([...investigations, ...complaints]).filter((m) => !m.documentId || !exclude.has(m.documentId));
    return { status: memories.length > 0 ? "used" : "empty", memories };
  } catch (error) {
    return { status: "failed", memories: [], error: message(error, "Hindsight memory could not be read.") };
  }
}

/** Store every detected pattern in the defect_alerts table, keeping any AI analysis already saved. */
export async function syncAlerts(complaints: Complaint[]): Promise<DefectAlert[]> {
  const alerts = detectAlerts(complaints);
  // Preserve AI explanation fields on an upsert, while refreshing rule evidence.
  if (alerts.length > 0) {
    const { error } = await supabaseAdmin.from("defect_alerts").upsert(
      alerts.map((a) => ({
        pattern_key: a.key,
        product_name: a.productName,
        category: a.category,
        signal: a.signal,
        score: a.score,
        complaint_count: a.complaints.length,
        batch_ids: a.batches.map((b) => b.batchId),
        first_seen: a.firstSeen,
        last_seen: a.lastSeen,
        evidence: a.evidence as unknown as NonNullable<Json>,
        updated_at: new Date().toISOString(),
      })),
      { onConflict: "pattern_key" },
    );
    if (error) throw new Error("Defect alerts could not be stored in Supabase.");
  }
  // Clear stale patterns too: the complaint set is authoritative, and an alert
  // that falls below the threshold should no longer remain in the dashboard.
  const activeKeys = alerts.map((a) => a.key);
  const { data: storedKeys, error: readError } = await supabaseAdmin.from("defect_alerts").select("pattern_key");
  if (readError) throw new Error("Stored defect alerts could not be reconciled.");
  const staleKeys = (storedKeys ?? []).map((row) => row.pattern_key).filter((key) => !activeKeys.includes(key));
  if (staleKeys.length > 0) {
    const { error: deleteError } = await supabaseAdmin.from("defect_alerts").delete().in("pattern_key", staleKeys);
    if (deleteError) throw new Error("Outdated defect alerts could not be cleared.");
  }
  return alerts;
}

export interface ComplaintProcessing {
  triage: StoredTriage | null;
  memory: { status: MemoryStatus; recalled: number; retained: boolean; error?: string };
  ai: { status: "ok" | "failed" | "not_connected"; error?: string };
}

/** Runs after a complaint is saved: recall what memory knows, assess it, remember it, refresh alerts. */
export async function processComplaint(db: Db, id: string): Promise<ComplaintProcessing> {
  const { data: complaint, error } = await db.from("complaints").select("*").eq("id", id).maybeSingle();
  if (error || !complaint) throw new Error("That complaint could not be found.");
  // The caller may read this complaint (checked above). Pattern detection needs every
  // complaint, which customers cannot read themselves, so load them with the service client.
  const complaints = await allComplaints(supabaseAdmin);
  await syncAlerts(complaints);

  // Recall before retaining, so the new complaint cannot be recalled as its own precedent.
  const recalled = await recallFor(
    `${complaint.category} problem with ${complaint.product_name}, batch ${complaint.batch_id}: ${complaint.description}`,
    `Earlier investigations into ${complaint.category} problems on ${complaint.product_name} or similar products: conclusion, corrective action and outcome`,
    new Set([complaintDocumentId(complaint.reference)]),
  );

  let retained = false;
  let memoryError = recalled.error;
  if (isConfigured("hindsight")) {
    try {
      // Recall can fail independently; still provision the bank before first retain.
      await ensureBank();
      await hindsight.retain([complaintMemory(complaint)]);
      retained = true;
    } catch (err) {
      memoryError = message(err, "The complaint could not be saved to Hindsight memory.");
    }
  }

  const samePattern = complaints.filter(
    (c) => c.id !== complaint.id && patternKey(c.product_name, c.category) === patternKey(complaint.product_name, complaint.category),
  );
  let triage: StoredTriage | null = null;
  let ai: ComplaintProcessing["ai"] = { status: "not_connected" };
  if (isConfigured("groq")) {
    try {
      const raw = triageSchema.parse(
        await groq.completeJson(
          `You are the intake assistant of Product Failure Detective, a product quality tool. A new customer complaint has just been recorded. Using the stored counts and the MEMORIES, tell the quality team what this complaint may relate to.\n${NO_CONFIRMATION_RULES}\nJSON keys: "summary" (one sentence on what the customer experienced), "related_pattern" (whether it resembles earlier complaints; empty string if nothing relates), "memory_insight" (what earlier complaints or investigations in MEMORIES say that is relevant, including past conclusions and corrective actions that worked), "suggested_action" (one practical next step), "cited_memory_ids" (ids of the memories you relied on).`,
          `NEW COMPLAINT ${complaint.reference}: product ${complaint.product_name}, batch ${complaint.batch_id}, category ${complaint.category}, received ${complaint.submitted_on}.\nCustomer wrote: "${complaint.description}"\n\nPRODUCT-LEVEL SIGNALS: ${samePattern.length} matching records for this product and issue category; ${samePattern.filter((c) => c.batch_id === complaint.batch_id).length} matching records share this batch. These are internal evidence counts, not customer-facing wording. Describe only the anonymized technical pattern; do not mention other customers or say that another customer reported anything.\n\n${memoryBlock(recalled.memories)}`,
        ),
      );
      triage = {
        ...sanitizeTriage(raw, recalled.memories),
        model: GROQ_MODEL,
        memory_status: recalled.status,
        recalled_count: recalled.memories.length,
        created_at: new Date().toISOString(),
      };
      ai = { status: "ok" };
    } catch (err) {
      ai = { status: "failed", error: message(err, "The AI assessment could not be produced.") };
    }
  }

  const changes: Database["public"]["Tables"]["complaints"]["Update"] = {};
  if (triage) changes.ai_triage = triage as unknown as Json;
  if (retained) changes.memory_synced_at = new Date().toISOString();
  let resultAi = ai;
  let triagePersisted = !triage;
  let memoryMarkerPersisted = !retained;
  if (Object.keys(changes).length > 0) {
    const { data: updated, error: saveError } = await supabaseAdmin
      .from("complaints")
      .update(changes)
      .eq("id", complaint.id)
      .select("id, ai_triage, memory_synced_at")
      .maybeSingle();
    if (saveError || !updated) {
      console.error("Complaint AI results could not be stored:", saveError?.message ?? "No updated row returned");
      resultAi = { status: "failed", error: "The complaint is saved, but its AI assessment or memory-sync marker could not be persisted. Retry processing." };
      memoryError = "Hindsight may have retained the complaint, but Supabase could not confirm its sync status. Retry memory sync.";
    } else {
      triagePersisted = !triage || Boolean(updated.ai_triage);
      memoryMarkerPersisted = !retained || Boolean(updated.memory_synced_at);
      if (!triagePersisted) resultAi = { status: "failed", error: "The AI assessment could not be confirmed as saved. Retry processing." };
      if (!memoryMarkerPersisted) memoryError = "Hindsight retained the complaint, but Supabase did not confirm its memory-sync marker. Retry memory sync.";
    }
  }

  return {
    triage: resultAi.status === "ok" && triagePersisted && triage ? triage : null,
    memory: {
      status: recalled.status,
      recalled: recalled.memories.length,
      retained: retained && memoryMarkerPersisted,
      ...(memoryError ? { error: memoryError } : {}),
    },
    ai: resultAi,
  };
}

export type AnalysisOutcome = { ok: true; analysis: StoredAnalysis } | { ok: false; error: string };

/** Explains one detected pattern with Groq, using what Hindsight recalls about similar cases. */
export async function analyseAlert(db: Db, key: string): Promise<AnalysisOutcome> {
  if (!isConfigured("groq")) return { ok: false, error: "Groq AI is not connected yet, so no AI explanation can be written." };
  const complaints = await allComplaints(db);
  const alert = (await syncAlerts(complaints)).find((a) => a.key === key);
  if (!alert) return { ok: false, error: "These complaints no longer meet the alert threshold." };

  const { data: investigations, error: investigationsError } = await db.from("investigations").select("*");
  if (investigationsError) return { ok: false, error: "Investigation history could not be loaded, so the alert was not analysed." };
  const current = linkedInvestigation(alert, investigations ?? []);
  const batches = alert.batches.map((b) => `${b.batchId} (${b.count})`).join(", ");
  const recalled = await recallFor(
    `${alert.category} complaints about ${alert.productName} or similar products: ${alert.sharedTerms.join(", ")}`,
    `Earlier investigations into ${alert.category} problems, especially on ${alert.productName} or batches ${alert.batches.map((b) => b.batchId).join(", ")}: was it a confirmed defect or a false alarm, and which corrective action worked`,
    new Set(alert.complaints.map((c) => complaintDocumentId(c.reference))),
  );

  try {
    const raw = alertAnalysisSchema.parse(
      await groq.completeJson(
        `You are the analysis assistant of Product Failure Detective, a product quality tool. Fixed rules have grouped customer complaints about one product and issue category into a possible defect alert. Explain the alert to the quality team, using the complaints, the rule-based evidence and the MEMORIES of earlier complaints and investigations.\n${NO_CONFIRMATION_RULES}\nJSON keys: "summary" (two sentences at most), "explanation" (what the complaints have in common and why that may matter), "evidence" (array of {"point", "complaint_refs"} where complaint_refs are reference numbers from COMPLAINTS that support the point), "batch_connection" (what the batch distribution suggests, or that it shows no link), "hypotheses" (possible causes worth checking, each phrased as a possibility), "memory_insight" (what MEMORIES of earlier investigations and complaints add: similar past cases, whether they were confirmed defects or false alarms, which corrective actions worked), "cited_memory_ids" (ids of the memories you relied on), "recommended_checks" (concrete checks for an investigator).`,
        `ALERT: ${alert.productName} / ${alert.category}. ${alert.complaints.length} complaints between ${alert.firstSeen} and ${alert.lastSeen}. Batches (complaint count): ${batches}.\nInvestigation of this pattern so far: ${current ? `${current.reference}, conclusion "${current.verification}"` : "none opened"}.\n\nRULE-BASED EVIDENCE:\n${alert.evidence.map((e) => `- ${e.title}. ${e.detail}`).join("\n")}\n\nCOMPLAINTS:\n${alert.complaints
          .slice(0, 40)
          .map((c) => `- ${c.reference} | ${c.submitted_on} | batch ${c.batch_id} | ${c.description}`)
          .join("\n")}\n\n${memoryBlock(recalled.memories)}`,
      ),
    );
    const analysis: StoredAnalysis = {
      ...sanitizeAnalysis(raw, recalled.memories, new Set(alert.complaints.map((c) => c.reference))),
      model: GROQ_MODEL,
      memory_status: recalled.status,
      recalled_count: recalled.memories.length,
    };
    const { data: savedAlert, error } = await supabaseAdmin
      .from("defect_alerts")
      .update({
        ai_analysis: analysis as unknown as Json,
        ai_analysed_at: new Date().toISOString(),
        ai_complaint_count: alert.complaints.length,
      })
      .eq("pattern_key", alert.key)
      .select("pattern_key")
      .maybeSingle();
    if (error || !savedAlert) return { ok: false, error: "The AI explanation could not be saved to the matching alert. Please refresh and retry." };
    return { ok: true, analysis };
  } catch (err) {
    console.error("Alert analysis failed:", err);
    return { ok: false, error: message(err, "The AI explanation could not be produced. Please try again.") };
  }
}

export type MemorySave = { status: "saved" } | { status: "not_connected" } | { status: "failed"; error: string };

/** Replaces the investigation's memory document with its latest findings, conclusion and outcome. */
export async function rememberInvestigation(db: Db, id: string): Promise<MemorySave> {
  if (!isConfigured("hindsight")) return { status: "not_connected" };
  const [{ data: investigation, error: investigationError }, { data: findings, error: findingsError }] = await Promise.all([
    db.from("investigations").select("*").eq("id", id).maybeSingle(),
    db.from("investigation_findings").select("*").eq("investigation_id", id),
  ]);
  if (investigationError || findingsError) throw new Error("Investigation details and findings could not be loaded for Hindsight sync.");
  if (!investigation) throw new Error("That investigation could not be found.");
  try {
    await ensureBank();
    await hindsight.retain([investigationMemory(investigation, findings ?? [])]);
  } catch (err) {
    return { status: "failed", error: message(err, "The investigation could not be saved to Hindsight memory.") };
  }
  const { error: syncError } = await supabaseAdmin
    .from("investigations")
    .update({ memory_synced_at: new Date().toISOString() })
    .eq("id", id);
  if (syncError) return { status: "failed", error: "Investigation was retained, but its Supabase memory-sync status could not be saved." };
  return { status: "saved" };
}

export type MemorySync = { ok: true; complaints: number; investigations: number } | { ok: false; error: string };

/** Sends every record that is not yet in memory (for example the sample data) to Hindsight. */
export async function syncMemory(db: Db): Promise<MemorySync> {
  if (!isConfigured("hindsight")) return { ok: false, error: "Hindsight memory is not connected yet." };
  const complaints = (await allComplaints(db)).filter((c) => !c.memory_synced_at);
  const [{ data: investigations, error: investigationsError }, { data: findings, error: findingsError }] = await Promise.all([
    db.from("investigations").select("*").is("memory_synced_at", null),
    db.from("investigation_findings").select("*"),
  ]);
  if (investigationsError || findingsError) {
    return { ok: false, error: "Pending investigations and findings could not be loaded for memory sync." };
  }
  const byInvestigation = new Map<string, Finding[]>();
  for (const f of findings ?? []) byInvestigation.set(f.investigation_id, [...(byInvestigation.get(f.investigation_id) ?? []), f]);
  const pending: Investigation[] = investigations ?? [];

  try {
    await ensureBank();
    const items: MemoryItem[] = [
      ...pending.map((i) => investigationMemory(i, byInvestigation.get(i.id) ?? [])),
      ...complaints.map(complaintMemory),
    ];
    for (let i = 0; i < items.length; i += 25) await hindsight.retain(items.slice(i, i + 25));
  } catch (err) {
    return { ok: false, error: message(err, "Hindsight memory could not be updated.") };
  }
  const now = new Date().toISOString();
  const writes: PromiseLike<{ error: { message: string } | null }>[] = [];
  if (complaints.length > 0) {
    writes.push(supabaseAdmin.from("complaints").update({ memory_synced_at: now }).in("id", complaints.map((c) => c.id)));
  }
  if (pending.length > 0) {
    writes.push(supabaseAdmin.from("investigations").update({ memory_synced_at: now }).in("id", pending.map((i) => i.id)));
  }
  const writeResults = await Promise.all(writes);
  if (writeResults.some((result) => result.error)) {
    return { ok: false, error: "Hindsight accepted the records, but Supabase sync status could not be saved. Retry sync safely." };
  }
  return { ok: true, complaints: complaints.length, investigations: pending.length };
}

export type CustomerAssistantAnswer = { ok: true; answer: string } | { ok: false; error: string };

/** Answers a signed-in customer using only that customer's own complaint history. */
export async function answerCustomerQuestion(db: Db, userId: string, question: string): Promise<CustomerAssistantAnswer> {
  if (!isConfigured("groq")) return { ok: false, error: "The AI assistant is unavailable because Groq is not connected." };
  try {
    const { data, error } = await db.from("complaints").select("reference, product_name, batch_id, category, description, submitted_on, ai_triage").eq("created_by", userId).order("submitted_on", { ascending: false }).limit(8);
    if (error) return { ok: false, error: "I could not load your complaint history. Please try again." };
    const history = (data ?? []).map((c) => ({ reference: c.reference, product: c.product_name, batch: c.batch_id, category: c.category, description: c.description, submitted: c.submitted_on, aiAssessment: c.ai_triage }));
    const result = await groq.completeJson(
      "You are the friendly customer support assistant for Product Failure Detective. Answer clearly and briefly. Explain complaint submission and tracking. Summarize only the customer complaint history supplied below. Never call a suspected issue a confirmed defect: only a human investigation can confirm one. Never invent products, batches, references, company actions, or progress. If the history does not contain the answer, say so. Do not reveal other customers information. Return JSON with one string field: answer.",
      "CUSTOMER QUESTION: " + question + "\n\nTHIS SIGNED-IN CUSTOMER OWN RECENT COMPLAINTS ONLY: " + JSON.stringify(history),
    ) as { answer?: unknown };
    const answer = typeof result.answer === "string" ? result.answer.trim().slice(0, 1800) : "";
    if (!answer) return { ok: false, error: "I could not prepare an answer. Please try again." };
    return { ok: true, answer };
  } catch (err) {
    return { ok: false, error: message(err, "The AI assistant could not answer just now. Please try again.") };
  }
}

export type MemoryAnswer = { ok: true; text: string; sources: MemoryRef[] } | { ok: false; error: string };

export async function askMemory(question: string): Promise<MemoryAnswer> {
  if (!isConfigured("hindsight")) return { ok: false, error: "Hindsight memory is not connected yet." };
  try {
    await ensureBank();
    const answer = await hindsight.reflect(question);
    return { ok: true, ...answer };
  } catch (err) {
    return { ok: false, error: message(err, "Hindsight memory could not answer. Please try again.") };
  }
}

export type ExtractionOutcome = { ok: true; fields: Extraction } | { ok: false; error: string };

/** Reads a free-text complaint and proposes the form fields. A person reviews them before saving. */
export async function extractComplaint(db: Db, text: string): Promise<ExtractionOutcome> {
  if (!isConfigured("groq")) return { ok: false, error: "Groq AI is not connected yet, so the form cannot be filled in automatically." };
  const [{ data: products }, { data: batches }] = await Promise.all([
    db.from("products").select("name").order("name").limit(200),
    db.from("batches").select("batch_id, product_name").order("batch_id").limit(400),
  ]);
  try {
    const fields = extractionSchema.parse(
      await groq.completeJson(
        `You read a customer complaint message and extract fields for a complaint form. Use only what the message says; leave a field as an empty string when the message does not state it. Never guess a batch ID.\nKnown products: ${(products ?? []).map((p) => p.name).join("; ") || "none"}. If the message clearly means one of them, use that exact name.\nKnown batch IDs: ${(batches ?? []).map((b) => `${b.batch_id} (${b.product_name})`).join("; ") || "none"}.\nAllowed categories: ${CATEGORIES.join("; ")}. Pick the closest one, or "Other".\nJSON keys: "customer_name", "product_name", "batch_id", "category", "description" (the problem in the customer's own words, without greetings or contact details). Answer with one JSON object only.`,
        text,
      ),
    );
    return { ok: true, fields };
  } catch (err) {
    return { ok: false, error: message(err, "The AI could not read that message. Please fill in the form by hand.") };
  }
}

export interface ServiceStatus {
  state: "connected" | "not_connected" | "error";
  detail: string;
}

async function check(service: Service, ping: () => Promise<void>, okDetail: string, missing: string): Promise<ServiceStatus> {
  if (!isConfigured(service)) return { state: "not_connected", detail: missing };
  try {
    await ping();
    return { state: "connected", detail: okDetail };
  } catch (err) {
    return { state: "error", detail: message(err, "The connection check failed.") };
  }
}

export async function integrationStatus(): Promise<{ groq: ServiceStatus; hindsight: ServiceStatus }> {
  const [groqStatus, hindsightStatus] = await Promise.all([
    check("groq", pingGroq, `Checked just now. Model: ${GROQ_MODEL}.`, "No Groq key has been saved yet."),
    check("hindsight", pingHindsight, "Checked just now. Memory bank: product-failure-detective.", "No Hindsight key has been saved yet."),
  ]);
  return { groq: groqStatus, hindsight: hindsightStatus };
}
