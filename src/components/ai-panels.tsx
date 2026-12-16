import type { ReactNode } from "react";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Brain, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { parseStoredAnalysis, type MemoryRef, type MemoryStatus, type StoredTriage } from "@/lib/ai-analysis";
import { analyseDefectAlert, askHindsightMemory } from "@/lib/ai.functions";
import { formatDateTime } from "@/lib/format";
import type { DefectAlertRow } from "@/lib/queries";

const sourceLabels: Record<MemoryRef["source"], string> = {
  investigation: "Earlier investigation",
  complaint: "Earlier complaint",
  other: "Remembered fact",
};

export function MemoryList({ memories }: { memories: MemoryRef[] }) {
  return (
    <ul className="space-y-2">
      {memories.map((m) => (
        <li key={m.id} className="rounded-lg border bg-card p-2.5 text-sm">
          <p className="text-xs font-medium text-primary">
            {sourceLabels[m.source]}
            {m.occurredAt ? <span className="font-normal text-muted-foreground"> · {m.occurredAt.slice(0, 10)}</span> : null}
          </p>
          <p className="mt-0.5 leading-relaxed text-card-foreground">{m.text}</p>
        </li>
      ))}
    </ul>
  );
}

function memoryNote(status: MemoryStatus, recalled: number): string {
  if (status === "not_connected") return "Hindsight memory was not connected when this was written, so no earlier cases were used.";
  if (status === "failed") return "Hindsight memory could not be read when this was written, so no earlier cases were used.";
  if (status === "empty") return "Hindsight memory was checked and held nothing related to this yet.";
  return `Hindsight recalled ${recalled} memories, but none was relevant enough to rely on.`;
}

/** What long-term memory contributed. Shows only memories that were really recalled. */
export function MemoryInsight({
  insight,
  memories,
  status,
  recalled,
}: {
  insight: string;
  memories: MemoryRef[];
  status: MemoryStatus;
  recalled: number;
}) {
  return (
    <div className="rounded-lg border border-primary/20 bg-primary-soft p-3" data-testid="memory-insight">
      <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-primary uppercase">
        <Brain className="size-3.5" /> From Hindsight memory
      </p>
      {memories.length > 0 && insight ? (
        <>
          <p className="mt-1.5 text-sm leading-relaxed text-accent-foreground">{insight}</p>
          <details className="mt-2">
            <summary className="cursor-pointer text-sm font-medium text-primary">
              Show the {memories.length} {memories.length === 1 ? "memory" : "memories"} this relies on
            </summary>
            <div className="mt-2">
              <MemoryList memories={memories} />
            </div>
          </details>
        </>
      ) : (
        <p className="mt-1.5 text-sm text-accent-foreground">{memoryNote(status, recalled)}</p>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h4>
      <div className="mt-1.5 text-sm leading-relaxed text-card-foreground">{children}</div>
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

/** The Groq explanation of one alert. Always presented as a hypothesis. */
export function AiAnalysis({
  patternKey,
  row,
  complaintCount,
}: {
  patternKey: string;
  row: DefectAlertRow | undefined;
  complaintCount: number;
}) {
  const queryClient = useQueryClient();
  const analyse = useServerFn(analyseDefectAlert);
  const stored = parseStoredAnalysis(row?.ai_analysis);

  const run = useMutation({
    mutationFn: async () => {
      const result = await analyse({ data: { key: patternKey } });
      if (!result.ok) throw new Error(result.error);
      return result.analysis;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["defect-alerts"] });
      toast.success("AI explanation updated");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The AI explanation could not be produced."),
  });

  const stale = stored && row?.ai_complaint_count != null && row.ai_complaint_count !== complaintCount;

  return (
    <div className="rounded-lg border bg-muted/30 p-3 sm:p-4" data-testid="ai-analysis">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-card-foreground">
            <Sparkles className="size-4 text-primary" /> AI explanation
          </p>
          <p className="text-xs text-muted-foreground">A hypothesis written by Groq AI. It does not confirm a defect.</p>
        </div>
        <Button variant="outline" size="sm" disabled={run.isPending} onClick={() => run.mutate()}>
          {run.isPending ? <Loader2 className="animate-spin" /> : stored ? <RefreshCw /> : <Sparkles />}
          {run.isPending ? "Analysing…" : stored ? "Analyse again" : "Explain with AI"}
        </Button>
      </div>

      {run.isPending ? (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          Recalling earlier cases from memory and reading the complaints…
        </p>
      ) : null}

      {!stored && !run.isPending ? (
        <p className="mt-3 text-sm text-muted-foreground">No AI explanation has been written for this alert yet.</p>
      ) : null}

      {stored ? (
        <div className="mt-3 space-y-4">
          {stale ? (
            <p className="rounded-md bg-signal-soft p-2 text-xs font-medium text-signal-foreground">
              Written when this alert had {row?.ai_complaint_count} complaints; it now has {complaintCount}. Analyse again to include the new ones.
            </p>
          ) : null}
          <p className="text-sm font-medium leading-relaxed text-card-foreground">{stored.summary}</p>
          {stored.explanation ? <Section title="What the complaints have in common">{stored.explanation}</Section> : null}
          {stored.evidence.length > 0 ? (
            <Section title="Evidence the AI points to">
              <ul className="space-y-1.5">
                {stored.evidence.map((e) => (
                  <li key={e.point}>
                    {e.point}
                    {e.complaint_refs.length > 0 ? (
                      <span className="ml-1 font-mono text-xs text-muted-foreground">({e.complaint_refs.join(", ")})</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
          {stored.batch_connection ? <Section title="Manufacturing batches">{stored.batch_connection}</Section> : null}
          {stored.hypotheses.length > 0 ? (
            <Section title="Possible causes to check">
              <Bullets items={stored.hypotheses} />
            </Section>
          ) : null}
          <MemoryInsight
            insight={stored.memory_insight}
            memories={stored.memories}
            status={stored.memory_status}
            recalled={stored.recalled_count}
          />
          {stored.recommended_checks.length > 0 ? (
            <Section title="Suggested checks">
              <Bullets items={stored.recommended_checks} />
            </Section>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Written by Groq ({stored.model}){row?.ai_analysed_at ? ` on ${formatDateTime(row.ai_analysed_at)}` : ""}.
          </p>
        </div>
      ) : null}
    </div>
  );
}

/** The AI's first read of a single complaint, made when it was recorded. */
export function TriageBlock({ triage }: { triage: StoredTriage }) {
  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3" data-testid="ai-triage">
      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <Sparkles className="size-4 text-primary" /> AI first assessment
        </p>
        <p className="text-xs text-muted-foreground">Written by Groq AI when the complaint was recorded. Not a confirmed finding.</p>
      </div>
      <p className="text-sm leading-relaxed text-foreground">{triage.summary}</p>
      {triage.related_pattern ? <Section title="Possible link to earlier complaints">{triage.related_pattern}</Section> : null}
      <MemoryInsight
        insight={triage.memory_insight}
        memories={triage.memories}
        status={triage.memory_status}
        recalled={triage.recalled_count}
      />
      {triage.suggested_action ? <Section title="Suggested next step">{triage.suggested_action}</Section> : null}
    </div>
  );
}


/**
 * Live long-term-memory explorer for administrators. Answers and source cards
 * come directly from Hindsight; no demo memories or fabricated examples.
 */
export function HindsightInsights() {
  const ask = useServerFn(askHindsightMemory);
  const [question, setQuestion] = useState(
    "Look across previous complaints and investigations. What recurring product issues, batch connections, confirmed findings, false alarms, and corrective actions should the team remember?",
  );
  const run = useMutation({
    mutationFn: async (prompt: string) => {
      const result = await ask({ data: { question: prompt } });
      if (!result.ok) throw new Error(result.error);
      return result;
    },
  });

  return (
    <div className="rounded-xl border border-primary/20 bg-card p-4 shadow-card sm:p-5" data-testid="hindsight-insights">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <Brain className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold text-card-foreground">Hindsight memory insights</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Ask what the system has learned from earlier complaints and investigations. Every answer shows the memories Hindsight actually used.
          </p>
        </div>
      </div>

      <form
        className="mt-4 space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          const prompt = question.trim();
          if (prompt.length >= 5) run.mutate(prompt);
        }}
      >
        <Textarea
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          rows={3}
          maxLength={500}
          aria-label="Question for Hindsight memory"
          placeholder="Ask about earlier complaints, investigations or corrective actions…"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Hindsight retrieves relevant history; it does not invent missing records.</p>
          <Button type="submit" size="sm" disabled={run.isPending || question.trim().length < 5}>
            {run.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {run.isPending ? "Searching memory…" : "Ask Hindsight"}
          </Button>
        </div>
      </form>

      {run.isError ? (
        <p role="alert" className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {run.error instanceof Error ? run.error.message : "Hindsight could not answer this question."}
        </p>
      ) : null}

      {run.data ? (
        <div className="mt-4 space-y-3 border-t pt-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">Hindsight's answer</p>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-card-foreground">{run.data.text || "Hindsight returned no written summary."}</p>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Sources actually recalled · {run.data.sources.length}
            </p>
            {run.data.sources.length > 0 ? (
              <MemoryList memories={run.data.sources} />
            ) : (
              <p className="rounded-lg border p-3 text-sm text-muted-foreground">
                No source memories were returned for this question. Treat the answer as having no cited historical records.
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
