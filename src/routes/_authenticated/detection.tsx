import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Info, Radar, TrendingUp } from "lucide-react";
import { AlertCard } from "@/components/alert-card";
import { EmptyState, PageError, PageHeader, PagePending, Panel } from "@/components/page";
import { detectAlerts, linkedInvestigation, MIN_COMPLAINTS_FOR_ALERT } from "@/lib/detection";
import { complaintsQuery, defectAlertsQuery, investigationsQuery } from "@/lib/queries";
import { complaintMovements } from "@/lib/analytics";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/detection")({
  head: () =>
    pageMeta("Defect detection", "Possible defect alerts found in customer complaints, with the evidence behind each one."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(complaintsQuery),
      context.queryClient.ensureQueryData(investigationsQuery),
      context.queryClient.ensureQueryData(defectAlertsQuery),
    ]),
  pendingComponent: PagePending,
  errorComponent: PageError,
  component: DetectionPage,
});

function DetectionPage() {
  const { data: complaints } = useSuspenseQuery(complaintsQuery);
  const { data: investigations } = useSuspenseQuery(investigationsQuery);
  const { data: stored } = useSuspenseQuery(defectAlertsQuery);
  const alerts = detectAlerts(complaints);
  const movements = complaintMovements(complaints, new Date().toISOString().slice(0, 10));

  return (
    <>
      <PageHeader
        title="Defect detection"
        description="Groups of complaints that look related: similar wording, recurring issues and links between manufacturing batches."
      />

      <div className="mb-5 grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-primary/20 bg-primary-soft p-4 text-sm text-accent-foreground">
        <Info className="mt-0.5 size-4 text-primary" />
        <p>
          Alerts are produced by fixed rules over the {complaints.length} stored complaints ({MIN_COMPLAINTS_FOR_ALERT} or more
          for the same product and issue). Groq AI can then explain an alert, drawing on what Hindsight memory recalls about earlier
          complaints and investigations. Every alert is a <strong>possible</strong> defect until an investigation records a
          conclusion.
        </p>
      </div>

      <Panel
        title="Failure Radar"
        description="Observed complaint movement over the latest 30 days compared with the preceding 30 days. This highlights rising reports; it does not predict failures or confirm defects."
      >
        {movements.length === 0 ? (
          <div className="rounded-lg border border-dashed p-5 text-center">
            <TrendingUp className="mx-auto size-5 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium text-card-foreground">No rising complaint patterns in this window</p>
            <p className="mt-1 text-xs text-muted-foreground">A pattern appears here when at least two reports for the same product and issue arrive in the latest 30 days and exceed the preceding 30-day count.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {movements.slice(0, 5).map((movement) => (
              <div key={`${movement.productName}||${movement.category}`} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-semibold text-card-foreground">{movement.productName}</p>
                  <p className="text-sm text-muted-foreground">{movement.category} · {movement.batches.length} batch(es) represented</p>
                  <p className="mt-1 text-xs text-muted-foreground">Latest report: {movement.latestReport}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums text-card-foreground">{movement.currentCount} vs {movement.previousCount}</p>
                    <p className="text-xs text-muted-foreground">Current vs previous 30 days</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-signal-soft px-2.5 py-1 text-xs font-semibold text-signal-foreground">
                    <TrendingUp className="size-3" />
                    {movement.change === null ? "New activity" : `+${movement.change}%`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {alerts.length === 0 ? (
        <EmptyState icon={Radar} title="No patterns detected">
          No product has {MIN_COMPLAINTS_FOR_ALERT} or more complaints for the same issue yet.
        </EmptyState>
      ) : (
        <div className="space-y-4">
          {alerts.map((alert) => (
            <AlertCard key={alert.key} alert={alert} investigation={linkedInvestigation(alert, investigations)}
              row={stored.find((r) => r.pattern_key === alert.key)}
            />
          ))}
        </div>
      )}
    </>
  );
}
