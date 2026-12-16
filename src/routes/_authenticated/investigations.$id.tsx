import { useState, type FormEvent } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Brain, FolderSearch, Loader2, NotebookPen } from "lucide-react";
import { toast } from "sonner";
import { AiAnalysis } from "@/components/ai-panels";
import { EvidenceList } from "@/components/alert-card";
import { BatchTag, SampleTag, StatusBadge, VerdictBadge } from "@/components/badges";
import { EmptyState, PageError, PagePending, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { saveInvestigationToMemory } from "@/lib/ai.functions";
import type { MemorySave } from "@/lib/ai.server";
import { alertVerdict, detectAlerts, patternKey } from "@/lib/detection";
import {
  findingSchema,
  STATUSES,
  STATUS_LABELS,
  statusError,
  VERIFICATIONS,
  VERIFICATION_LABELS,
  verificationError,
  type Investigation,
  type InvestigationStatus,
  type Verification,
} from "@/lib/domain";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  addFinding,
  complaintsQuery,
  defectAlertsQuery,
  findingsQuery,
  investigationsQuery,
  updateInvestigation,
} from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/investigations/$id")({
  head: () => pageMeta("Investigation", "Findings, status, solution and outcome for one possible defect."),
  loader: async ({ context, params }) => {
    const [investigations] = await Promise.all([
      context.queryClient.ensureQueryData(investigationsQuery),
      context.queryClient.ensureQueryData(complaintsQuery),
      context.queryClient.ensureQueryData(findingsQuery(params.id)),
      context.queryClient.ensureQueryData(defectAlertsQuery),
    ]);
    if (!investigations.some((i) => i.id === params.id)) throw notFound();
  },
  pendingComponent: PagePending,
  errorComponent: PageError,
  notFoundComponent: () => (
    <EmptyState icon={FolderSearch} title="Investigation not found">
      <Link to="/investigations" className="font-medium text-primary underline">
        Back to investigations
      </Link>
    </EmptyState>
  ),
  component: InvestigationPage,
});

function InvestigationPage() {
  const { id } = Route.useParams();
  const { data: investigations } = useSuspenseQuery(investigationsQuery);
  const investigation = investigations.find((i) => i.id === id);
  if (!investigation) throw notFound();
  // Remount the editor when another person's saved changes arrive.
  return <InvestigationView key={investigation.updated_at} investigation={investigation} />;
}

function InvestigationView({ investigation }: { investigation: Investigation }) {
  const queryClient = useQueryClient();
  const { data: complaints } = useSuspenseQuery(complaintsQuery);
  const { data: findings } = useSuspenseQuery(findingsQuery(investigation.id));
  const { data: storedAlerts } = useSuspenseQuery(defectAlertsQuery);
  const remember = useServerFn(saveInvestigationToMemory);

  // Every saved change is also written to Hindsight, so memory holds the latest state.
  const saveToMemory = async (): Promise<MemorySave> => {
    try {
      return await remember({ data: { id: investigation.id } });
    } catch (error) {
      console.error(error);
      return { status: "failed", error: "The change is saved, but it could not be written to Hindsight memory." };
    }
  };
  const report = (saved: string, memory: MemorySave) => {
    if (memory.status === "saved") toast.success(`${saved} and saved to Hindsight memory`);
    else if (memory.status === "not_connected") toast.success(`${saved}. Hindsight memory is not connected, so it was not remembered.`);
    else toast.warning(`${saved}. ${memory.error}`);
  };

  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [solution, setSolution] = useState(investigation.solution);
  const [outcome, setOutcome] = useState(investigation.outcome);
  const [ruleError, setRuleError] = useState<string | null>(null);

  const key = patternKey(investigation.product_name, investigation.category);
  const related = complaints.filter((c) => patternKey(c.product_name, c.category) === key);
  const alert = detectAlerts(complaints).find((a) => a.key === key);
  const { verdict, label } = alertVerdict(investigation);

  const update = useMutation({
    mutationFn: async (input: Parameters<typeof updateInvestigation>[0]) => {
      await updateInvestigation(input);
      return saveToMemory();
    },
    onSuccess: async (memory) => {
      await queryClient.invalidateQueries({ queryKey: ["investigations"] });
      report("Investigation updated", memory);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The investigation could not be updated."),
  });

  const finding = useMutation({
    mutationFn: async (input: Parameters<typeof addFinding>[0]) => {
      await addFinding(input);
      return saveToMemory();
    },
    onSuccess: async (memory) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["findings"] }),
        queryClient.invalidateQueries({ queryKey: ["investigations"] }),
      ]);
      setNote("");
      report("Finding recorded", memory);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The finding could not be saved."),
  });

  const changeStatus = (next: InvestigationStatus) => {
    const problem = statusError(next, solution, outcome);
    setRuleError(problem);
    if (problem) return;
    update.mutate({ id: investigation.id, status: next, solution: solution.trim(), outcome: outcome.trim() });
  };

  const changeVerification = (next: Verification) => {
    const problem = verificationError(next, findings.length);
    setRuleError(problem);
    if (problem) return;
    update.mutate({ id: investigation.id, verification: next });
  };

  const submitFinding = (event: FormEvent) => {
    event.preventDefault();
    const parsed = findingSchema.safeParse({ note });
    if (!parsed.success) {
      setNoteError(parsed.error.issues[0]?.message ?? "Write the finding first");
      return;
    }
    setNoteError(null);
    finding.mutate({ investigation_id: investigation.id, note: parsed.data.note });
  };

  const dirty = solution !== investigation.solution || outcome !== investigation.outcome;

  return (
    <>
      <Link to="/investigations" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All investigations
      </Link>

      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-medium text-foreground">{investigation.reference}</span>
          <StatusBadge status={investigation.status} />
          <VerdictBadge verdict={verdict} label={label} />
          <SampleTag show={investigation.is_sample} />
        </div>
        <h1 className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl">{investigation.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {investigation.product_name} · {investigation.category} · opened {formatDate(investigation.opened_at)}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {investigation.batch_ids.map((b) => (
            <BatchTag key={b}>{b}</BatchTag>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="memory-state">
          <Brain className="size-3.5 text-primary" />
          {investigation.memory_synced_at
            ? `Saved to Hindsight memory on ${formatDateTime(investigation.memory_synced_at)}. Each change you save updates it.`
            : "Not yet in Hindsight memory. It is saved there the next time you record a change."}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <Panel title="Investigation findings" description="What the team has established so far, newest first.">
            <form onSubmit={submitFinding} noValidate className="grid gap-2">
              <Label htmlFor="finding-note">Record a finding</Label>
              <Textarea
                id="finding-note"
                rows={3}
                value={note}
                maxLength={4000}
                placeholder="What was inspected, measured or learned"
                aria-invalid={Boolean(noteError)}
                onChange={(e) => {
                  setNote(e.target.value);
                  setNoteError(null);
                }}
              />
              {noteError ? <p className="text-xs font-medium text-destructive">{noteError}</p> : null}
              <div>
                <Button type="submit" disabled={finding.isPending}>
                  {finding.isPending ? <Loader2 className="animate-spin" /> : <NotebookPen />}
                  Add finding
                </Button>
              </div>
            </form>

            {findings.length === 0 ? (
              <p className="mt-5 text-sm text-muted-foreground">No findings recorded yet.</p>
            ) : (
              <ol className="mt-5 space-y-4 border-l pl-4">
                {findings.map((f) => (
                  <li key={f.id} className="relative">
                    <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-primary ring-4 ring-card" />
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(f.created_at)} · {f.author_name}
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed whitespace-pre-wrap text-card-foreground">{f.note}</p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel title="Corrective action and outcome" description="What was done about it and what happened afterwards.">
            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="solution">Corrective action</Label>
                <Textarea id="solution" rows={3} maxLength={4000} value={solution} onChange={(e) => setSolution(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="outcome">Outcome</Label>
                <Textarea id="outcome" rows={3} maxLength={4000} value={outcome} onChange={(e) => setOutcome(e.target.value)} />
              </div>
              <div>
                <Button
                  disabled={!dirty || update.isPending}
                  onClick={() => update.mutate({ id: investigation.id, solution: solution.trim(), outcome: outcome.trim() })}
                >
                  {update.isPending ? <Loader2 className="animate-spin" /> : null}
                  Save corrective action and outcome
                </Button>
              </div>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Status and conclusion">
            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="status">Investigation status</Label>
                <Select value={investigation.status} onValueChange={(v) => changeStatus(v as InvestigationStatus)} disabled={update.isPending}>
                  <SelectTrigger id="status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="verification">Conclusion</Label>
                <Select
                  value={investigation.verification}
                  onValueChange={(v) => changeVerification(v as Verification)}
                  disabled={update.isPending}
                >
                  <SelectTrigger id="verification">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VERIFICATIONS.map((v) => (
                      <SelectItem key={v} value={v}>
                        {VERIFICATION_LABELS[v]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Confirmed defect, false alarm or still unresolved. A conclusion needs at least one finding, and is remembered for future analysis.
                </p>
              </div>
              {ruleError ? (
                <p role="alert" className="rounded-lg bg-critical-soft p-3 text-sm font-medium text-critical-foreground">
                  {ruleError}
                </p>
              ) : null}
            </div>
          </Panel>

          <Panel title="AI explanation" description="Review what the AI makes of these complaints and what memory recalls.">
            {alert ? (
              <AiAnalysis
                patternKey={key}
                row={storedAlerts.find((r) => r.pattern_key === key)}
                complaintCount={alert.complaints.length}
              />
            ) : (
              <p className="text-sm text-muted-foreground">There is no active alert to explain for this product and issue.</p>
            )}
          </Panel>

          <Panel title="Supporting evidence" description={`${related.length} complaints for this product and issue.`}>
            {alert ? (
              <EvidenceList alert={alert} />
            ) : (
              <p className="text-sm text-muted-foreground">These complaints no longer meet the alert threshold.</p>
            )}
            <ul className="mt-4 divide-y rounded-lg border">
              {related.map((c) => (
                <li key={c.id} className="p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-mono font-medium text-foreground">{c.reference}</span>
                    <span>{formatDate(c.submitted_on)}</span>
                    <BatchTag>{c.batch_id}</BatchTag>
                    <SampleTag show={c.is_sample} />
                  </div>
                  <p className="mt-1 text-card-foreground">{c.description}</p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
