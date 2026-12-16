import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, CopyCheck, Factory, Layers, Loader2, Repeat, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { AiAnalysis } from "@/components/ai-panels";
import { BatchTag, SampleTag, SignalBadge, VerdictBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { alertVerdict, type DefectAlert, type EvidenceKind, type SignalStrength } from "@/lib/detection";
import type { Investigation } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { openInvestigation, type DefectAlertRow } from "@/lib/queries";

const evidenceIcons: Record<EvidenceKind, LucideIcon> = {
  volume: Layers,
  similarity: CopyCheck,
  recurrence: Repeat,
  batch: Factory,
};

const signalRing: Record<SignalStrength, string> = {
  high: "border-critical/40 bg-critical-soft/60",
  medium: "border-signal/40 bg-signal-soft/60",
  low: "border-border bg-muted/40",
};
const signalBar: Record<SignalStrength, string> = {
  high: "bg-critical",
  medium: "bg-signal",
  low: "bg-muted-foreground/40",
};

export function EvidenceList({ alert }: { alert: DefectAlert }) {
  return (
    <ul className="space-y-2.5">
      {alert.evidence.map((e) => {
        const Icon = evidenceIcons[e.kind];
        return (
          <li key={e.kind} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
            <span className="mt-0.5 grid size-7 place-items-center rounded-md bg-primary-soft text-primary">
              <Icon className="size-3.5" />
            </span>
            <div>
              <p className="text-sm font-medium text-card-foreground">{e.title}</p>
              <p className="text-sm text-muted-foreground">{e.detail}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function AlertCard({
  alert,
  investigation,
  row,
}: {
  alert: DefectAlert;
  investigation: Investigation | undefined;
  row: DefectAlertRow | undefined;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { verdict, label } = alertVerdict(investigation);

  const open = useMutation({
    mutationFn: openInvestigation,
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["investigations"] });
      toast.success(`Investigation ${created.reference} opened`);
      await navigate({ to: "/investigations/$id", params: { id: created.id } });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The investigation could not be opened."),
  });

  return (
    <article
      className={
        "card-hover relative overflow-hidden rounded-xl border bg-card shadow-card" +
        (alert.signal === "high" ? " shadow-glow-critical" : "")
      }
      data-testid="alert-card"
    >
      <div className={alert.signal === "high" ? "shimmer-line h-0.5 w-full" : "h-0.5 w-full bg-transparent"} />
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <VerdictBadge verdict={verdict} label={label} />
          <SignalBadge signal={alert.signal} />
        </div>
        <h2 className="mt-3 font-display text-lg font-semibold text-card-foreground">{alert.productName}</h2>
        <p className="text-sm text-muted-foreground">
          {alert.category} · {alert.complaints.length} complaints · last reported {formatDate(alert.lastSeen)}
        </p>

        <div className="mt-5 rounded-lg border bg-muted/30 p-3.5">
          <h3 className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Signal strength</h3>
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-2 rounded-full transition-all duration-700 ease-out ${signalBar[alert.signal]}`}
                style={{ width: `${Math.min(100, (alert.score / 12) * 100)}%` }}
              />
            </div>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">score {alert.score}</span>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div>
            <h3 className="mb-2.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Supporting evidence</h3>
            <EvidenceList alert={alert} />
          </div>
          <div>
            <h3 className="mb-2.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Complaints by batch</h3>
            <ul className="space-y-2.5">
              {alert.batches.map((b) => (
                <li key={b.batchId}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <BatchTag>{b.batchId}</BatchTag>
                    <span className="tabular-nums text-muted-foreground">
                      {b.count} · {Math.round(b.share * 100)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-muted">
                    <div
                      className="h-1.5 rounded-full bg-gradient-to-r from-primary to-teal transition-all duration-700 ease-out"
                      style={{ width: `${b.share * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-5">
          <AiAnalysis patternKey={alert.key} row={row} complaintCount={alert.complaints.length} />
        </div>

        <Collapsible className="mt-5">
          <CollapsibleTrigger className="group flex items-center gap-1.5 rounded-md text-sm font-medium text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
            <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" />
            Show the {alert.complaints.length} complaints behind this alert
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="mt-3 divide-y rounded-lg border">
              {alert.complaints.map((c) => (
                <li key={c.id} className="p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-mono font-medium text-foreground">{c.reference}</span>
                    <span>{formatDate(c.submitted_on)}</span>
                    <BatchTag>{c.batch_id}</BatchTag>
                    <span>{c.customer_name}</span>
                    <SampleTag show={c.is_sample} />
                  </div>
                  <p className="mt-1 text-card-foreground">{c.description}</p>
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>

        <div className="mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {verdict === "unverified"
              ? "This is a pattern in the complaints, not a confirmed defect. Only an investigation can confirm it."
              : `Conclusion recorded on investigation ${investigation?.reference ?? ""}.`}
          </p>
          {investigation ? (
            <Button asChild variant="outline" className="shrink-0">
              <Link to="/investigations/$id" params={{ id: investigation.id }}>
                View investigation {investigation.reference}
              </Link>
            </Button>
          ) : (
            <Button
              className="shrink-0"
              disabled={open.isPending}
              onClick={() =>
                open.mutate({
                  title: `${alert.category} reports on ${alert.productName}`,
                  product_name: alert.productName,
                  category: alert.category,
                  batch_ids: alert.batches.map((b) => b.batchId),
                })
              }
            >
              {open.isPending ? <Loader2 className="animate-spin" /> : null}
              Open investigation
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
