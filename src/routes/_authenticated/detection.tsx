import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Info, Radar } from "lucide-react";
import { AlertCard } from "@/components/alert-card";
import { EmptyState, PageError, PageHeader, PagePending } from "@/components/page";
import { detectAlerts, linkedInvestigation, MIN_COMPLAINTS_FOR_ALERT } from "@/lib/detection";
import { complaintsQuery, defectAlertsQuery, investigationsQuery } from "@/lib/queries";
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
