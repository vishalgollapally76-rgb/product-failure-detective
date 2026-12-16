import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Brain, ClipboardList, FolderSearch, Loader2, Send, UploadCloud } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { MemoryList } from "@/components/ai-panels";
import { PageError, PageHeader, PagePending, Panel, StatCard } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { askHindsightMemory, getIntegrationStatus, syncRecordsToMemory } from "@/lib/ai.functions";
import { complaintsQuery, investigationsQuery } from "@/lib/queries";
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
          <p className="mt-3 font-display text-[2rem] leading-none font-bold tabular-nums text-card-foreground">{pending}</p>
          <Button className="mt-3" size="sm" disabled={pending === 0 || syncAll.isPending || !connected} onClick={() => syncAll.mutate()}>
            {syncAll.isPending ? <Loader2 className="animate-spin" /> : <UploadCloud />}
            {syncAll.isPending ? "Saving…" : "Save them to memory"}
          </Button>
        </div>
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
            <div role="status" className="mt-5 space-y-2">
              <p className="text-sm text-muted-foreground">Hindsight is searching its memory. This can take up to a minute.</p>
              <div className="shimmer-line h-1 w-full rounded-full" />
            </div>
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
