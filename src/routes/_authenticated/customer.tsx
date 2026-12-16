import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Bell, CheckCircle2, ClipboardList, Clock3, Package, ShieldCheck } from "lucide-react";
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

const productVisuals: Record<string, { icon: string; category: string }> = {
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

function CustomerHome() {
  const { data: complaints } = useSuspenseQuery(customerComplaintsQuery);
  const products = [...new Set(complaints.map((complaint) => complaint.product_name))];
  const latestComplaint = complaints[0];

  return (
    <div className="customer-motion-page">
      <PageHeader
        title="Customer support"
        description="Your products, complaint progress and support updates — all in one place."
        actions={<ComplaintFormDialog customerMode />}
      />

      <div className="customer-motion-stats mb-5 grid gap-3 sm:grid-cols-3">
        <Panel title="My complaints" description="Reports submitted from your account">
          <p className="text-3xl font-bold tabular-nums">{complaints.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">Total submitted reports</p>
        </Panel>
        <Panel title="My products" description="Products mentioned in your reports">
          <p className="text-3xl font-bold tabular-nums">{products.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">Products with complaint history</p>
        </Panel>
        <Panel title="Latest report" description="Most recently submitted complaint">
          <p className="text-lg font-semibold">{latestComplaint ? latestComplaint.reference : "—"}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {latestComplaint ? formatDate(latestComplaint.submitted_on) : "No reports yet"}
          </p>
        </Panel>
      </div>

      <Panel
        title="My products"
        description="Products you've reported an issue with. This list is built from your complaint history."
        className="customer-motion-panel mb-5"
      >
        {products.length === 0 ? (
          <EmptyState icon={Package} title="Your product list will appear here">
            When you submit a complaint, that product will be listed here for easy reference.
          </EmptyState>
        ) : (
          <div className="customer-motion-products grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => {
              const visual = productVisuals[product] ?? { icon: "📦", category: "Company product" };
              const productComplaints = complaints.filter((complaint) => complaint.product_name === product);
              const latest = productComplaints[0];
              return (
                <div key={product} className="customer-motion-product flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3">
                  <div className="grid size-14 shrink-0 place-items-center rounded-lg bg-muted text-3xl" aria-hidden="true">
                    {visual.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{product}</p>
                    <p className="text-xs text-muted-foreground">{visual.category}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {productComplaints.length} {productComplaints.length === 1 ? "report" : "reports"} · Last reported {latest ? formatDate(latest.submitted_on) : "—"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <div className="customer-motion-lower grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,1fr)]">
        <Panel title="Complaint tracking" description="Follow the recorded progress of each report." className="customer-motion-panel">
          {complaints.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No complaints submitted yet">
              Use “Raise a complaint” to tell the company about a product issue.
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {complaints.map((complaint) => (
                <li key={complaint.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{complaint.product_name} · {complaint.category}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        <span className="font-mono font-semibold text-foreground">{complaint.reference}</span>
                        {" · "}{formatDate(complaint.submitted_on)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/50 px-2.5 py-1 text-xs font-medium">
                      <CheckCircle2 className="size-3.5 text-success" /> Submitted
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
                    <div className="flex flex-col items-center">
                      <span className="size-2.5 rounded-full bg-success" />
                      <span className="my-1 h-7 w-px bg-border" />
                      <span className="size-2.5 rounded-full border-2 border-muted-foreground/40 bg-background" />
                    </div>
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm font-medium">Complaint received</p>
                        <p className="text-xs text-muted-foreground">Your report has been saved for the company quality team.</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Company review and next update</p>
                        <p className="text-xs text-muted-foreground">Progress will be shown here when the company records an update.</p>
                      </div>
                    </div>
                  </div>
                  {complaint.batch_id && complaint.batch_id !== "UNKNOWN" ? (
                    <div className="mt-3"><BatchTag>{complaint.batch_id}</BatchTag></div>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">Batch ID not provided</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="customer-motion-side space-y-5">
          <Panel title="Support updates" description="Company messages and progress updates" className="customer-motion-panel">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                <Bell className="size-4" />
              </span>
              <div>
                <p className="text-sm font-medium">No new company updates</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  When the company records a customer-facing update, check your complaint tracker for the latest information.
                </p>
              </div>
            </div>
          </Panel>
          <Panel title="What happens next" description="How your report is handled" className="customer-motion-panel">
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <Clock3 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">The quality team reviews the details you submitted.</p>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Similar reports may help the team identify a pattern. An AI match is an early signal, not proof of a defect.</p>
              </div>
              <p className="border-t pt-3 text-xs text-muted-foreground">
                Only an evidence-based investigation can confirm or rule out a product defect.
              </p>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
