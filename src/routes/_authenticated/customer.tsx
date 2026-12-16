import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react";
import { ComplaintFormDialog } from "@/components/complaint-form-dialog";
import { EmptyState, PageError, PageHeader, PagePending, Panel } from "@/components/page";
import { BatchTag } from "@/components/badges";
import { formatDate } from "@/lib/format";
import { customerComplaintsQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/customer")({
  head: () => pageMeta("Customer home", "Submit a product complaint and review your reports."),
  loader: ({ context }) => context.queryClient.ensureQueryData(customerComplaintsQuery),
  pendingComponent: PagePending,
  errorComponent: PageError,
  component: CustomerHome,
});

function CustomerHome() {
  const { data: complaints } = useSuspenseQuery(customerComplaintsQuery);

  return (
    <>
      <PageHeader
        title="Customer support"
        description="Report a product issue and keep track of the complaints you have submitted."
        actions={<ComplaintFormDialog customerMode />}
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <Panel title="Your submitted complaints" description="Only reports submitted from your signed-in account are listed here.">
          <p className="text-3xl font-bold tabular-nums">{complaints.length}</p>
          <p className="text-sm text-muted-foreground">Reports linked to your account</p>
        </Panel>
        <Panel title="What happens next" description="Your report is saved for the company quality team to review.">
          <p className="text-sm leading-relaxed text-muted-foreground">
            The system may compare your report with relevant complaint patterns. An AI match is an early signal, not proof of a defect.
            The company must review evidence before confirming a problem.
          </p>
        </Panel>
      </div>
      <Panel title="My complaints" description="Your submitted reports and their current recorded details.">
        {complaints.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No complaints submitted yet">
            Use “Raise a complaint” to tell the company about a product issue.
          </EmptyState>
        ) : (
          <ul className="divide-y">
            {complaints.map((complaint) => (
              <li key={complaint.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-mono font-semibold text-foreground">{complaint.reference}</span>
                  <span>{formatDate(complaint.submitted_on)}</span>
                  {complaint.batch_id && complaint.batch_id !== "UNKNOWN" ? (
                    <BatchTag>{complaint.batch_id}</BatchTag>
                  ) : (
                    <span>Batch ID not provided</span>
                  )}
                </div>
                <p className="mt-1 font-semibold">{complaint.product_name} · {complaint.category}</p>
                <p className="mt-1 text-sm text-muted-foreground">{complaint.description}</p>
                {complaint.ai_triage && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    AI review information is available to the quality team. It is not a confirmed defect finding.
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
