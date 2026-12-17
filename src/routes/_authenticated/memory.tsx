import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, Brain, CheckCircle2, ClipboardList, Clock3, Database, FolderSearch, Loader2, Send, Sparkles, UploadCloud } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { MemoryList } from "@/components/ai-panels";
import { PageError, PageHeader, PagePending, Panel, StatCard } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { askHindsightMemory, getIntegrationStatus, syncRecordsToMemory } from "@/lib/ai.functions";
import { complaintsQuery, investigationsQuery } from "@/lib/queries";
import { parseStoredTriage } from "@/lib/ai-analysis";
import { formatDateTime } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/memory")({
  head: () =>
    pageMeta("Memory", "What Hindsight long-term memory holds about past complaints and investigations, and what it has learned."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(complaintsQuery),
      context.queryClient.ensureQueryData(investigationsQuery),
    ]),
  pendingComponent: PagePending,
  errorComponent: PageError,
  component: MemoryPage,
});

const SUGGESTIONS = [
  "Which past problems were confirmed defects, and what fixed them?",
  "Which alerts turned out to be false alarms?",
  "What do we know about leakage problems and their causes?",
];

function MemoryPage() {
  const queryClient = useQueryClient();
  const { data: complaints } = useSuspenseQuery(complaintsQuery);
  const { data: investigations } = useSuspenseQuery(investigationsQuery);
  const fetchStatus = useServerFn(getIntegrationStatus);
  const sync = useServerFn(syncRecordsToMemory);
  const ask = useServerFn(askHindsightMemory);
  const status = useQuery({ queryKey: ["integration-status"], queryFn: () => fetchStatus(), staleTime: 30_000 });
  const [question, setQuestion] = useState("");
  const [questionError, setQuestionError] = useState<string | null>(null);

  const rememberedComplaints = complaints.filter((c) => c.memory_synced_at).length;
  const rememberedInvestigations = investigations.filter((i) => i.memory_synced_at).length;
  const pending = complaints.length - rememberedComplaints + investigations.length - rememberedInvestigations;
  const connection = status.data?.hindsight;
  const connected = connection?.state === "connected";

  // Build this replay only from timestamps and AI/memory results actually stored
  // with the underlying records. It is an activity summary, not a fabricated
  // agent trace or a claim that every internal step has an audit event.
  const memoryEvents = [
    ...complaints.flatMap((complaint) => {
      const triage = parseStoredTriage(complaint.ai_triage);
      return [
        {
          id: `${complaint.id}-received`,
          timestamp: complaint.created_at,
          title: `Complaint ${complaint.reference} received`,
          detail: `${complaint.product_name} · ${complaint.category} · batch ${complaint.batch_id}`,
          kind: "complaint" as const,
          status: "Recorded",
        },
        ...(triage
          ? [{
              id: `${complaint.id}-triage`,
              timestamp: triage.created_at,
              title: "AI intake assessment generated",
              detail: `Groq analysed the report; Hindsight returned ${triage.recalled_count} relevant memories.`,
              kind: "analysis" as const,
              status: triage.memory_status === "used" ? "Memory used" : triage.memory_status === "empty" ? "No relevant memories" : triage.memory_status === "failed" ? "Memory unavailable" : "Not connected",
            }]
          : []),
        ...(complaint.memory_synced_at
          ? [{
              id: `${complaint.id}-memory`,
              timestamp: complaint.memory_synced_at,
              title: "Complaint retained in Hindsight",
              detail: `The complaint record ${complaint.reference} was saved to long-term memory.`,
              kind: "memory" as const,
              status: "Remembered",
            }]
          : []),
      ];
    }),
    ...investigations.flatMap((investigation) => [
      {
        id: `${investigation.id}-opened`,
        timestamp: investigation.opened_at,
        title: `Investigation ${investigation.reference} opened`,
        detail: `${investigation.product_name} · ${investigation.category} · ${investigation.batch_ids.length} batch(es)`,
        kind: "investigation" as const,
        status: investigation.verification === "confirmed_defect" ? "Confirmed by investigation" : investigation.verification === "not_a_defect" ? "Ruled out by investigation" : "Unresolved",
      },
      ...(investigation.memory_synced_at
        ? [{
            id: `${investigation.id}-memory`,
            timestamp: investigation.memory_synced_at,
            title: "Investigation knowledge retained",
            detail: `Investigation ${investigation.reference} and its recorded outcome were saved to Hindsight.`,
            kind: "memory" as const,
            status: "Remembered",
          }]
        : []),
    ]),
  ]
    .filter((event) => Number.isFinite(Date.parse(event.timestamp)))
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, 12);

  const syncAll = useMutation({
    mutationFn: async () => {
      const result = await sync();
      if (!result.ok) throw new Error(result.error);
      return result;
    },
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["complaints"] }),
        queryClient.invalidateQueries({ queryKey: ["investigations"] }),
      ]);
      toast.success(`${result.complaints} complaints and ${result.investigations} investigations saved to Hindsight memory`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Hindsight memory could not be updated."),
  });

  const answer = useMutation({
    mutationFn: async (text: string) => {
      const result = await ask({ data: { question: text } });
      if (!result.ok) throw new Error(result.error);
      return result;
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Hindsight memory could not answer."),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = question.trim();
    if (text.length < 5) {
      setQuestionError("Write a question first");
      return;
    }
    setQuestionError(null);
    answer.mutate(text);
  };

  return (
    <>
      <PageHeader
        title="Memory"
        description="Hindsight long-term memory keeps every complaint and every investigation outcome, so later analysis can learn from earlier cases."
      />

      {status.isSuccess && !connected ? (
        <p role="alert" className="mb-4 rounded-xl border border-signal/40 bg-signal-soft p-4 text-sm text-signal-foreground">
          {connection?.state === "error"
            ? `Hindsight memory has a connection problem: ${connection.detail}`
            : "Hindsight memory is not connected yet, so nothing is being remembered."}{" "}
          <Link to="/integrations" className="font-medium underline">
            See integrations
          </Link>
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <StatCard
          label="Complaints in memory"
          value={rememberedComplaints}
          hint={`of ${complaints.length} on record`}
          icon={ClipboardList}
        />
        <StatCard
          label="Investigations in memory"
          value={rememberedInvestigations}
          hint={`of ${investigations.length} on record`}
          icon={FolderSearch}
          tone="success"
        />
        <div className="col-span-2 rounded-xl border bg-card p-4 shadow-card sm:p-5 lg:col-span-1">
          <p className="text-sm font-medium text-muted-foreground">Records not yet in memory</p>
          <p className="mt-3 text-3xl font-bold tabular-nums text-card-foreground">{pending}</p>
          <Button className="mt-3" size="sm" disabled={pending === 0 || syncAll.isPending || !connected} onClick={() => syncAll.mutate()}>
            {syncAll.isPending ? <Loader2 className="animate-spin" /> : <UploadCloud />}
            {syncAll.isPending ? "Saving…" : "Save them to memory"}
          </Button>
        </div>
      </div>

      <div className="mt-4">
        <Panel
          title="AI Memory Replay"
          description="A traceable view of complaint intake, saved AI assessments, and records retained in Hindsight. Each entry comes from stored application data."
        >
          {memoryEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center">
              <Activity className="mx-auto size-6 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium text-card-foreground">No memory activity yet</p>
              <p className="mt-1 text-xs text-muted-foreground">New complaints and investigation records will appear here as the application processes and remembers them.</p>
            </div>
          ) : (
            <ol className="space-y-0">
              {memoryEvents.map((event, index) => {
                const EventIcon = event.kind === "memory" ? Brain : event.kind === "analysis" ? Sparkles : event.kind === "investigation" ? FolderSearch : ClipboardList;
                return (
                  <li key={event.id} className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-3 pb-5 last:pb-0">
                    {index < memoryEvents.length - 1 ? <span aria-hidden="true" className="absolute top-8 bottom-0 left-[0.95rem] w-px bg-border" /> : null}
                    <span className={`relative z-10 grid size-8 place-items-center rounded-full border bg-card ${event.kind === "memory" ? "text-primary" : event.kind === "analysis" ? "text-signal" : "text-muted-foreground"}`}>
                      <EventIcon className="size-4" />
                    </span>
                    <div className="min-w-0 rounded-lg border bg-card p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-card-foreground">{event.title}</p>
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock3 className="size-3" /> {formatDateTime(event.timestamp)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{event.detail}</p>
                      <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground">
                        {event.kind === "memory" ? <Database className="size-3" /> : event.kind === "analysis" ? <Sparkles className="size-3" /> : <CheckCircle2 className="size-3" />}
                        {event.status}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
            This is a record-based activity replay, not a complete audit log of every model or agent operation. Hindsight memory processing can be asynchronous.
          </p>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Ask memory" description="Hindsight answers from what it remembers and shows the memories it used.">
          <form onSubmit={submit} noValidate className="grid gap-2">
            <Label htmlFor="memory-question">Your question</Label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <Input
                id="memory-question"
                value={question}
                maxLength={500}
                placeholder="e.g. Have we seen heating failures before?"
                aria-invalid={Boolean(questionError)}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  setQuestionError(null);
                }}
              />
              <Button type="submit" disabled={answer.isPending || !connected}>
                {answer.isPending ? <Loader2 className="animate-spin" /> : <Send />}
                Ask
              </Button>
            </div>
            {questionError ? <p className="text-xs font-medium text-destructive">{questionError}</p> : null}
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={answer.isPending || !connected}
                  onClick={() => {
                    setQuestion(s);
                    answer.mutate(s);
                  }}
                  className="rounded-full border bg-muted/50 px-3 py-1 text-left text-xs text-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </form>

          {answer.isPending ? (
            <p role="status" className="mt-5 text-sm text-muted-foreground">
              Hindsight is searching its memory. This can take up to a minute.
            </p>
          ) : null}
          {answer.data && !answer.isPending ? (
            <div className="mt-5 space-y-4" data-testid="memory-answer">
              <div className="rounded-lg border border-primary/20 bg-primary-soft p-4 text-sm leading-relaxed text-accent-foreground [&_h1]:mt-3 [&_h1]:font-semibold [&_h2]:mt-3 [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:font-semibold [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-2 [&_p:first-child]:mt-0 [&_ul]:list-disc [&_ul]:pl-5">
                <ReactMarkdown>{answer.data.text || "Memory returned no answer."}</ReactMarkdown>
              </div>
              {answer.data.sources.length > 0 ? (
                <div>
                  <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Memories this answer relied on ({answer.data.sources.length})
                  </h3>
                  <MemoryList memories={answer.data.sources} />
                </div>
              ) : null}
            </div>
          ) : null}
        </Panel>

        <Panel title="How memory is used">
          <ul className="space-y-3 text-sm text-card-foreground">
            {[
              "Every new complaint is saved to memory, and memory is asked for similar earlier complaints and investigations at that moment.",
              "Every investigation change is saved: findings, the conclusion (confirmed defect, false alarm or unresolved), the corrective action and its outcome.",
              "When an alert is explained, the AI is given what memory recalls, so past confirmed defects, false alarms and fixes that worked shape the explanation.",
              "The database stays the record of truth for lists and charts; memory is only used for recalling experience.",
            ].map((line) => (
              <li key={line} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5">
                <Brain className="mt-0.5 size-4 text-primary" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t pt-4 text-xs text-muted-foreground">
            Hindsight processes new memories in the background, so a record saved a moment ago can take a minute or two before it
            can be recalled.
          </p>
        </Panel>
      </div>
    </>
  );
}
