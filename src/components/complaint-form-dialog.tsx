import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Activity, BellRing, Brain, CheckCircle2, ClipboardCheck, FolderSearch, Loader2, Plus, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { TriageBlock } from "@/components/ai-panels";
import { ComplaintEvidencePicker } from "@/components/complaint-evidence";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { analyseComplaintEvidence, extractComplaintFields, processNewComplaint } from "@/lib/ai.functions";
import type { ComplaintProcessing } from "@/lib/ai.server";
import type { StoredTriage } from "@/lib/ai-analysis";
import { CATEGORIES, complaintSchema, todayISO, type Complaint, type ComplaintInput } from "@/lib/domain";
import { catalogQuery, createComplaint, investigationsQuery, openInvestigation, uploadComplaintEvidence } from "@/lib/queries";

type Fields = "customer_name" | "product_name" | "batch_id" | "category" | "description" | "submitted_on";

const PRODUCT_EXAMPLES = [
  "AquaPure Water Purifier",
  "VoltEdge Power Bank",
  "CoolBreeze Air Conditioner",
  "HomeEase Washing Machine",
  "ThermoPro Electric Kettle",
  "NovaTech Smartphone",
  "BrightView LED Television",
  "ChillBox Refrigerator",
  "QuickHeat Microwave Oven",
  "SwiftCharge Adapter",
] as const;

const PRODUCT_VISUALS: Record<string, { icon: string; category: string }> = {
  "AquaPure Water Purifier": { icon: "💧", category: "Water purifier" },
  "VoltEdge Power Bank": { icon: "🔋", category: "Power bank" },
  "CoolBreeze Air Conditioner": { icon: "❄️", category: "Air conditioner" },
  "HomeEase Washing Machine": { icon: "🫧", category: "Washing machine" },
  "ThermoPro Electric Kettle": { icon: "🫖", category: "Electric kettle" },
  "NovaTech Smartphone": { icon: "📱", category: "Smartphone" },
  "BrightView LED Television": { icon: "📺", category: "LED television" },
  "ChillBox Refrigerator": { icon: "🧊", category: "Refrigerator" },
  "QuickHeat Microwave Oven": { icon: "🍲", category: "Microwave oven" },
  "SwiftCharge Adapter": { icon: "🔌", category: "Charging adapter" },
};
const EXAMPLE_BATCH_IDS: Record<(typeof PRODUCT_EXAMPLES)[number], readonly string[]> = {
  "AquaPure Water Purifier": ["AP-WP-2601", "AP-WP-2602", "AP-WP-2603", "AP-WP-2604", "AP-WP-2605", "AP-WP-2606"],
  "VoltEdge Power Bank": ["VE-PB-2601", "VE-PB-2602", "VE-PB-2603", "VE-PB-2604", "VE-PB-2605", "VE-PB-2606"],
  "CoolBreeze Air Conditioner": ["CB-AC-2601", "CB-AC-2602", "CB-AC-2603", "CB-AC-2604", "CB-AC-2605", "CB-AC-2606"],
  "HomeEase Washing Machine": ["HE-WM-2601", "HE-WM-2602", "HE-WM-2603", "HE-WM-2604", "HE-WM-2605", "HE-WM-2606"],
  "ThermoPro Electric Kettle": ["TP-EK-2601", "TP-EK-2602", "TP-EK-2603", "TP-EK-2604", "TP-EK-2605", "TP-EK-2606"],
  "NovaTech Smartphone": ["NT-SP-2601", "NT-SP-2602", "NT-SP-2603", "NT-SP-2604", "NT-SP-2605", "NT-SP-2606"],
  "BrightView LED Television": ["BV-TV-2601", "BV-TV-2602", "BV-TV-2603", "BV-TV-2604", "BV-TV-2605", "BV-TV-2606"],
  "ChillBox Refrigerator": ["CH-RF-2601", "CH-RF-2602", "CH-RF-2603", "CH-RF-2604", "CH-RF-2605", "CH-RF-2606"],
  "QuickHeat Microwave Oven": ["QH-MO-2601", "QH-MO-2602", "QH-MO-2603", "QH-MO-2604", "QH-MO-2605", "QH-MO-2606"],
  "SwiftCharge Adapter": ["SC-AD-2601", "SC-AD-2602", "SC-AD-2603", "SC-AD-2604", "SC-AD-2605", "SC-AD-2606"],
};

function batchOptionsForProduct(productName: string, catalogBatches: { batch_id: string; product_name: string }[] = []) {
  const examples = EXAMPLE_BATCH_IDS[productName as keyof typeof EXAMPLE_BATCH_IDS] ?? [];
  const registered = catalogBatches.filter((batch) => batch.product_name === productName).map((batch) => batch.batch_id);
  return [...new Set([...registered, ...examples])];
}

const empty = (): Record<Fields, string> => ({
  customer_name: "",
  product_name: "",
  batch_id: "",
  category: "",
  description: "",
  submitted_on: todayISO(),
});

interface Result {
  saved: Complaint;
  processing: ComplaintProcessing | null;
  evidenceCount: number;
  evidenceWarnings: string[];
}

/** Keep internal record references out of customer-facing AI copy. */
function customerFriendlyText(value: string): string {
  return value
    .replace(/\bcomplaint(?:\s+(?:id|reference))?\s*[:#-]?\s*CMP-[A-Z0-9-]+\b/gi, "an earlier complaint")
    .replace(/\binvestigation(?:\s+(?:id|reference))?\s*[:#-]?\s*INV-[A-Z0-9-]+\b/gi, "an earlier investigation")
    .replace(/\b(?:CMP|INV|MEM)-[A-Z0-9-]+\b/gi, "an earlier record")
    .replace(/\b(?:memory|record)\s+id\s*[:#]?\s*[a-f0-9-]{8,}\b/gi, "an earlier record")
    .replace(/\b(?:another|other|different|multiple|several)\s+customers?\s+(?:have\s+)?reported\b/gi, "a recurring product-level pattern has been observed")
    .replace(/\b(?:another|other|different)\s+customer(?:'s)?\s+(?:complaint|report)\b/gi, "a product-level pattern")
    .replace(/\b(?:other|multiple|several)\s+customers?\b/gi, "product-level signals")
    .replace(/\bcustomers?\s+(?:have\s+)?reported\b/gi, "the available product information indicates")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function CustomerCareExplanation({
  complaint,
  processing,
}: {
  complaint: Complaint;
  processing: ComplaintProcessing | null;
}) {
  const description = complaint.description.trim();
  const serious = /smoke|sparks?|burning smell|electric shock|shocking|fire|flame|swollen battery|battery swelling|overheat|overheating|exposed wire/i.test(description)
    || ["Overheating", "Electrical fault"].includes(complaint.category);
  const triage = processing?.triage ?? null;
  const related = Boolean(triage?.related_pattern.trim() || triage?.memory_insight.trim());
  const batch = complaint.batch_id === "UNKNOWN" ? null : complaint.batch_id;

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <div className="mb-4 flex items-center gap-2">
            <span className="grid size-10 place-items-center rounded-xl border border-success/20 bg-success/10 text-success">
              <CheckCircle2 className="size-5" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-success">Complaint received</span>
          </div>
          <h3 className="text-xl font-bold tracking-tight sm:text-2xl">We're sorry for the inconvenience.</h3>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Thank you for bringing this to our attention. Your complaint has been successfully registered and is available to the company's quality team for review.
          </p>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border bg-background/75 p-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Complaint reference</p>
              <p className="mt-1 font-mono text-sm font-bold">{complaint.reference}</p>
            </div>
            <div className="rounded-xl border bg-background/75 p-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Current status</p>
              <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
                <span className="size-2 rounded-full bg-success" /> Registered for review
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
            <span>{complaint.product_name}</span>
            <span>{complaint.category}</span>
            {batch ? <span>Batch {batch}</span> : null}
          </div>
        </div>
      </section>

      {serious ? (
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-destructive">
            <AlertTriangle className="size-4" /> Important safety guidance
          </p>
          <p className="mt-2 text-sm leading-6 text-foreground">
            Your description may involve a safety concern. Please stop using the product and keep away from it. Contact the manufacturer's support or an authorised service centre for guidance. If there is immediate danger, contact local emergency services.
          </p>
        </div>
      ) : null}

      <section className="rounded-2xl border p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-bold">AI complaint review</h4>
              <span className="rounded-full border bg-muted/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {triage ? "Analysis complete" : "Review pending"}
              </span>
            </div>
            {triage ? (
              <>
                <p className="mt-2 text-sm leading-6 text-foreground">
                  {related
                    ? "We found product-level information that may help the quality team review this issue."
                    : "Your complaint has been reviewed. No sufficiently relevant previous pattern was identified in the available records."}
                </p>
                {triage.summary ? <p className="mt-2 text-sm leading-6 text-muted-foreground">{customerFriendlyText(triage.summary)}</p> : null}
                {triage.related_pattern ? (
                  <div className="mt-3 rounded-xl border border-warning/30 bg-warning/5 p-3">
                    <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
                      <Activity className="size-4 text-warning" /> Related product insight
                    </p>
                    <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{customerFriendlyText(triage.related_pattern)}</p>
                  </div>
                ) : null}
                {triage.memory_insight ? (
                  <div className="mt-3 rounded-xl border bg-muted/30 p-3">
                    <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
                      <Brain className="size-4 text-primary" /> Relevant product context
                    </p>
                    <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{customerFriendlyText(triage.memory_insight)}</p>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Your complaint is safely recorded. The AI review could not be completed right now, but this does not affect your submission. The quality team can still review your report.
              </p>
            )}
          </div>
        </div>
        {related ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-primary/5 p-3 text-xs leading-5 text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            This insight describes a possible product-level pattern, not another person's complaint. It helps the quality team investigate; it does not confirm a product defect.
          </div>
        ) : null}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-start gap-3 rounded-xl border p-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-success/10 text-success">
            <ClipboardCheck className="size-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">Report registered</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Your complaint is saved in your account and available in the quality team's complaint workspace.</p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-xl border p-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <BellRing className="size-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">Stay informed</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Check your complaint tracking page for status changes and updates shared by the company.</p>
          </div>
        </div>
      </section>

      <div className="flex items-start gap-2 px-1 text-xs leading-5 text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
        Similarity signals are preliminary. Only the company's investigation can confirm whether a product defect exists.
      </div>
    </div>
  );
}

function memoryLine(processing: ComplaintProcessing | null): string {
  if (!processing) return "The complaint is saved, but the memory and AI step did not finish. It can be saved to memory later from the Memory page.";
  const { memory } = processing;
  if (memory.status === "not_connected") return "Hindsight memory is not connected, so this complaint was not saved to memory.";
  if (!memory.retained) return memory.error ?? "The complaint could not be saved to Hindsight memory.";
  if (memory.status === "failed") return "Saved to Hindsight memory, but earlier cases could not be recalled this time.";
  return memory.recalled > 0
    ? `Saved to Hindsight memory. ${memory.recalled} related ${memory.recalled === 1 ? "memory was" : "memories were"} recalled.`
    : "Saved to Hindsight memory. Nothing related was remembered yet.";
}

export function ComplaintFormDialog({ customerMode = false, triggerClassName }: { customerMode?: boolean; triggerClassName?: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const processComplaint = useServerFn(processNewComplaint);
  const screenEvidence = useServerFn(analyseComplaintEvidence);
  const extract = useServerFn(extractComplaintFields);
  const { data: catalog } = useQuery(catalogQuery);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(() => empty());
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);

  const reset = () => {
    setValues(empty());
    setErrors({});
    setMessage("");
    setResult(null);
    setEvidenceFiles([]);
  };

  const mutation = useMutation({
    mutationFn: async (input: { complaint: ComplaintInput; evidence: File[] }): Promise<Result> => {
      const saved = await createComplaint(input.complaint);
      const evidenceWarnings: string[] = [];
      let evidenceCount = 0;
      if (input.evidence.length > 0) {
        try {
          const uploaded = await uploadComplaintEvidence(saved.id, input.evidence);
          evidenceCount = uploaded.length;
          for (const item of uploaded) {
            if (!item.mime_type.startsWith("image/")) continue;
            const screened = await screenEvidence({ data: { complaintId: saved.id, evidenceId: item.id } });
            if (!screened.ok) {
              evidenceWarnings.push(`${item.original_filename}: automatic photo screening was unavailable; the quality team can review it manually.`);
            } else if (screened.result.relevance === "unrelated") {
              evidenceWarnings.push(`${item.original_filename}: this photo may not show the selected product or reported issue. Please check that the correct image was attached. The complaint remains submitted for review.`);
            } else if (screened.result.relevance === "uncertain") {
              evidenceWarnings.push(`${item.original_filename}: the photo was unclear to the AI and will need a manual review.`);
            }
          }
          if (uploaded.some((item) => item.mime_type.startsWith("video/"))) {
            evidenceWarnings.push("Video evidence was saved and will be reviewed by the quality team; automatic screening currently checks photos only.");
          }
        } catch (error) {
          console.error("Complaint evidence upload failed:", error);
          evidenceWarnings.push(error instanceof Error ? error.message : "The complaint was saved, but its evidence could not be uploaded. Please contact the quality team.");
        }
      }
      try {
        return { saved, processing: await processComplaint({ data: { id: saved.id } }), evidenceCount, evidenceWarnings };
      } catch (error) {
        console.error(error);
        return { saved, processing: null, evidenceCount, evidenceWarnings };
      }
    },
    onSuccess: async (outcome) => {
      await Promise.all(
        [["complaints"], ["customer-complaints"], ["defect-alerts"], ["catalog"]].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(`Complaint ${outcome.saved.reference} recorded`);
      setEvidenceFiles([]);
      setResult(outcome);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The complaint could not be saved."),
  });

  const investigate = useMutation({
    mutationFn: () =>
      openInvestigation({
        title: `${result?.saved.product_name ?? "Product"} — ${result?.saved.category ?? "Issue"} investigation`,
        product_name: result?.saved.product_name ?? "",
        category: result?.saved.category ?? "Other",
        batch_ids: result?.saved.batch_id ? [result.saved.batch_id] : [],
      }),
    onSuccess: async (investigation) => {
      await queryClient.invalidateQueries({ queryKey: ["investigations"] });
      setOpen(false);
      reset();
      void navigate({ to: "/investigations/$id", params: { id: investigation.id } });
      toast.success("Investigation opened. Its status remains unverified until findings support a conclusion.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The investigation could not be opened."),
  });

  const fill = useMutation({
    mutationFn: async (text: string) => {
      const outcome = await extract({ data: { text } });
      if (!outcome.ok) throw new Error(outcome.error);
      return outcome.fields;
    },
    onSuccess: (fields) => {
      setValues((v) => ({
        ...v,
        customer_name: fields.customer_name || v.customer_name,
        product_name: fields.product_name || v.product_name,
        batch_id: (fields.batch_id || v.batch_id).toUpperCase(),
        category: fields.category || v.category,
        description: fields.description || v.description,
      }));
      setErrors({});
      toast.success("Form filled in by AI. Please check each field before saving.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The AI could not read that message."),
  });

  const set = (field: Fields, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => {
      const next = { ...e };
      delete next[field];
      return next;
    });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (customerMode && ![...new Set([...PRODUCT_EXAMPLES, ...(catalog?.products ?? [])])].includes(values.product_name)) {
      setErrors((current) => ({ ...current, product_name: "Please select a product registered by the company." }));
      return;
    }
    if (customerMode && values.batch_id && !batchOptionsForProduct(values.product_name, catalog?.batches ?? []).includes(values.batch_id)) {
      setErrors((current) => ({ ...current, batch_id: "Please select a batch registered for this product." }));
      return;
    }
    const parsed = complaintSchema.safeParse({
      ...values,
      // Keep the database-compatible fallback internal; customers see a genuinely optional field.
      batch_id: customerMode && !values.batch_id.trim() ? "UNKNOWN" : values.batch_id,
    });
    if (!parsed.success) {
      const next: Partial<Record<Fields, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as Fields | undefined;
        if (field && !next[field]) next[field] = issue.message;
      }
      setErrors(next);
      return;
    }
    mutation.mutate({ complaint: parsed.data, evidence: customerMode ? evidenceFiles : [] });
  };

  const error = (field: Fields) =>
    errors[field] ? (
      <p id={`${field}-error`} className="text-xs font-medium text-destructive">
        {errors[field]}
      </p>
    ) : null;
  const aria = (field: Fields) => ({
    "aria-invalid": Boolean(errors[field]),
    ...(errors[field] ? { "aria-describedby": `${field}-error` } : {}),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next && result) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button className={triggerClassName}>
          <Plus /> {customerMode ? "Raise a complaint" : "New complaint"}
        </Button>
      </DialogTrigger>
      <DialogContent className={`max-h-[92dvh] overflow-y-auto ${customerMode ? "sm:max-w-2xl" : "sm:max-w-lg"}`}>
        {result ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="size-5 text-success" /> Complaint {result.saved.reference} recorded
              </DialogTitle>
              <DialogDescription>
                {result.saved.product_name}{customerMode && result.saved.batch_id === "UNKNOWN" ? "" : ` · batch ${result.saved.batch_id}`} · {result.saved.category}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              {result.evidenceCount > 0 ? (
                <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
                  {result.evidenceCount} evidence {result.evidenceCount === 1 ? "file was" : "files were"} attached to your complaint.
                </p>
              ) : null}
              {result.evidenceWarnings.length ? (
                <div role="status" className="space-y-1 rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm">
                  <p className="font-semibold">Evidence review note</p>
                  {result.evidenceWarnings.map((warning, index) => <p key={index} className="text-muted-foreground">{warning}</p>)}
                </div>
              ) : null}
              {customerMode ? (
                <CustomerCareExplanation complaint={result.saved} processing={result.processing} />
              ) : (
                <>
                  <p className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-lg border bg-muted/40 p-3 text-sm" data-testid="memory-line">
                    <Brain className="mt-0.5 size-4 text-primary" />
                    <span>{memoryLine(result.processing)}</span>
                  </p>
                  {result.processing?.triage ? (
                    <TriageBlock triage={result.processing.triage} />
                  ) : result.processing ? (
                    <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
                      {result.processing.ai.status === "not_connected"
                        ? "Groq AI is not connected, so no AI assessment was written."
                        : (result.processing.ai.error ?? "The AI assessment could not be produced.")}
                    </p>
                  ) : null}
                </>
              )}
            </div>
            {!customerMode ? (
              <div className="rounded-xl border border-primary/20 bg-primary-soft/50 p-3 text-sm">
                <p className="font-semibold text-foreground">Next step: investigate this report</p>
                <p className="mt-1 text-muted-foreground">
                  Open an investigation workspace to record checks and findings. The issue will remain unverified until evidence supports a conclusion.
                </p>
              </div>
            ) : null}
            <DialogFooter className="flex-wrap sm:justify-between">
              <Button type="button" variant="outline" onClick={reset}>
                {customerMode ? "Submit another" : "Record another"}
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => { setOpen(false); reset(); }}>
                  Done
                </Button>
                {!customerMode && (
                  <Button type="button" disabled={investigate.isPending} onClick={() => investigate.mutate()}>
                    {investigate.isPending ? <Loader2 className="animate-spin" /> : <FolderSearch />}
                    {investigate.isPending ? "Opening…" : "Open investigation"}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{customerMode ? "Tell us about your product issue" : "Record a customer complaint"}</DialogTitle>
              <DialogDescription>
                {customerMode
                  ? "Share what happened. Your report will be saved for the company quality team to review."
                  : "Saved complaints are included in defect detection and analytics straight away, and remembered for later analysis."}
              </DialogDescription>
            </DialogHeader>

            {!customerMode && <div className="grid gap-2 rounded-lg border border-primary/20 bg-primary-soft p-3">
              <Label htmlFor="ai-message" className="flex items-center gap-1.5">
                <Sparkles className="size-4 text-primary" /> Fill in with AI (optional)
              </Label>
              <Textarea
                id="ai-message"
                rows={3}
                className="bg-card"
                maxLength={4000}
                placeholder="Paste the customer's email or message here"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={fill.isPending || message.trim().length < 15}
                  onClick={() => fill.mutate(message.trim())}
                >
                  {fill.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
                  {fill.isPending ? "Reading…" : "Read message and fill in the form"}
                </Button>
                <p className="text-xs text-accent-foreground">Groq AI suggests the fields; you check them before saving.</p>
              </div>
            </div>}

            <form onSubmit={submit} noValidate className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="customer_name">{customerMode ? "Your name" : "Customer name"}</Label>
                <Input
                  id="customer_name"
                  value={values.customer_name}
                  onChange={(e) => set("customer_name", e.target.value)}
                  maxLength={100}
                  {...aria("customer_name")}
                />
                {error("customer_name")}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="product_name">Product name</Label>
                  {customerMode ? (
                    <Select value={values.product_name} onValueChange={(value) => { setValues((current) => ({ ...current, product_name: value, batch_id: "" })); setErrors(({ product_name: _product, batch_id: _batch, ...rest }) => rest); }}>
                      <SelectTrigger id="product_name" {...aria("product_name")}>
                        <SelectValue placeholder={catalog?.products.length ? "Select a company product" : "Product catalogue unavailable"} />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        {[...new Set([...PRODUCT_EXAMPLES, ...(catalog?.products ?? [])])].map((product) => {
                          const visual = PRODUCT_VISUALS[product] ?? { icon: "📦", category: "Company product" };
                          return (
                            <SelectItem key={product} value={product}>
                              <span className="flex items-center gap-2.5">
                                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-lg">{visual.icon}</span>
                                <span className="flex flex-col items-start">
                                  <span>{product}</span>
                                  <span className="text-[11px] text-muted-foreground">{visual.category}</span>
                                </span>
                              </span>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  ) : (
                    <>
                      <Input
                        id="product_name"
                        list="product-options"
                        placeholder="Choose or enter a product name"
                        value={values.product_name}
                        onChange={(e) => set("product_name", e.target.value)}
                        maxLength={100}
                        {...aria("product_name")}
                      />
                      <datalist id="product-options">
                        {[...new Set([...PRODUCT_EXAMPLES, ...(catalog?.products ?? [])])].map((p) => (
                          <option key={p} value={p} />
                        ))}
                      </datalist>
                    </>
                  )}
                  {error("product_name")}
                  {customerMode && !catalog?.products.length ? (
                    <p className="text-xs text-muted-foreground">The company has not added any products to the catalogue yet. Please contact customer support.</p>
                  ) : null}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="batch_id">{customerMode ? "Manufacturing batch ID (optional)" : "Manufacturing batch ID"}</Label>
                  {customerMode ? (
                    <Select
                      value={values.batch_id || "none"}
                      onValueChange={(value) => set("batch_id", value === "none" ? "" : value)}
                      disabled={!values.product_name || batchOptionsForProduct(values.product_name, catalog?.batches ?? []).length === 0}
                    >
                      <SelectTrigger id="batch_id" className="font-mono" {...aria("batch_id")}>
                        <SelectValue placeholder={!values.product_name ? "Select a product first" : "Choose a batch ID"} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">I don't know my batch ID</SelectItem>
                        {batchOptionsForProduct(values.product_name, catalog?.batches ?? []).map((batchId) => (
                          <SelectItem key={batchId} value={batchId}>{batchId}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <>
                      <Input
                        id="batch_id"
                        list="batch-options"
                        className="font-mono"
                        placeholder="e.g. AB-2609-C"
                        value={values.batch_id}
                        onChange={(e) => set("batch_id", e.target.value.toUpperCase())}
                        maxLength={40}
                        {...aria("batch_id")}
                      />
                      <datalist id="batch-options">
                        {(catalog?.batches ?? []).map((batch) => (
                          <option key={batch.batch_id} value={batch.batch_id} />
                        ))}
                      </datalist>
                    </>
                  )}
                  {customerMode && values.product_name && batchOptionsForProduct(values.product_name, catalog?.batches ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">No batch IDs are available for this product. You can still submit without one.</p>
                  ) : null}
                  {error("batch_id")}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="category">Issue category</Label>
                  <Select value={values.category} onValueChange={(v) => set("category", v)}>
                    <SelectTrigger id="category" {...aria("category")}>
                      <SelectValue placeholder="Choose a category" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {error("category")}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="submitted_on">Submission date</Label>
                  <Input
                    id="submitted_on"
                    type="date"
                    max={todayISO()}
                    value={values.submitted_on}
                    onChange={(e) => set("submitted_on", e.target.value)}
                    {...aria("submitted_on")}
                  />
                  {error("submitted_on")}
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="description">{customerMode ? "Describe what happened" : "Complaint description"}</Label>
                <Textarea
                  id="description"
                  rows={4}
                  placeholder={customerMode ? "When did you notice the issue? What happens? Include any details that may help us understand it." : "What happened, in the customer's words"}
                  value={values.description}
                  onChange={(e) => set("description", e.target.value)}
                  maxLength={2000}
                  {...aria("description")}
                />
                {error("description")}
              </div>
              {customerMode ? <ComplaintEvidencePicker files={evidenceFiles} onChange={setEvidenceFiles} disabled={mutation.isPending} /> : null}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={mutation.isPending}>
                  {mutation.isPending ? <Loader2 className="animate-spin" /> : null}
                  {mutation.isPending ? (customerMode ? "Submitting…" : "Saving and checking memory…") : (customerMode ? "Submit complaint" : "Save complaint")}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
