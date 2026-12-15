import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ClipboardList, FolderSearch, Package, Radar, TriangleAlert } from "lucide-react";
import { BatchTag, SignalBadge, StatusBadge, VerdictBadge } from "@/components/badges";
import { TrendChart } from "@/components/charts";
import { ComplaintFormDialog } from "@/components/complaint-form-dialog";
import { EmptyState, PageError, PageHeader, PagePending, Panel, StatCard } from "@/components/page";
import { Button } from "@/components/ui/button";
import { monthlyStats } from "@/lib/analytics";
import { alertVerdict, detectAlerts, linkedInvestigation } from "@/lib/detection";
import { isActiveStatus, todayISO } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { complaintsQuery, investigationsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Product Failure Detective" },
      { name: "description", content: "Complaint volume, possible defect alerts and open investigations at a glance." },
      { property: "og:title", content: "Dashboard — Product Failure Detective" },
      { property: "og:description", content: "Complaint volume, possible defect alerts and open investigations at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(complaintsQuery),
      context.queryClient.ensureQueryData(investigationsQuery),
    ]),
  pendingComponent: PagePending,
  errorComponent: PageError,
  component: Dashboard,
});

function Dashboard() {
  const { data: complaints } = useSuspenseQuery(complaintsQuery);
  const { data: investigations } = useSuspenseQuery(investigationsQuery);

  const alerts = detectAlerts(complaints).map((alert) => {
    const investigation = linkedInvestigation(alert, investigations);
    return { alert, investigation, ...alertVerdict(investigation) };
  });
  const unverified = alerts.filter((a) => a.verdict === "unverified");
  const active = investigations.filter((i) => isActiveStatus(i.status));
  const products = new Set(complaints.map((c) => c.product_name));
  const trend = monthlyStats(complaints, todayISO().slice(0, 7), 6);
  const thisMonth = trend[trend.length - 1]?.count ?? 0;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="What customers are reporting, which patterns need attention and what is being investigated."
        actions={
          <ComplaintFormDialog
            products={[...products].sort()}
            batches={[...new Set(complaints.map((c) => c.batch_id))].sort()}
          />
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total complaints" value={complaints.length} hint={`${thisMonth} this month`} icon={ClipboardList} />
        <StatCard label="Products affected" value={products.size} hint="With at least one complaint" icon={Package} />
        <StatCard
          label="Possible defect alerts"
          value={unverified.length}
          hint="Unverified patterns"
          icon={TriangleAlert}
          tone="signal"
        />
        <StatCard
          label="Open investigations"
          value={active.length}
          hint={`${investigations.length} in total`}
          icon={FolderSearch}
          tone="success"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Complaint trends" description="Complaints received per month over the last six months.">
          <TrendChart data={trend} />
        </Panel>

        <Panel
          title="Possible defect alerts"
          description="Strongest unverified patterns."
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/detection">View all</Link>
            </Button>
          }
        >
          {unverified.length === 0 ? (
            <EmptyState icon={Radar} title="No unverified patterns">
              No group of complaints currently meets the alert threshold.
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {unverified.slice(0, 4).map(({ alert, investigation, verdict, label }) => (
                <li key={alert.key} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <VerdictBadge verdict={verdict} label={label} />
                    <SignalBadge signal={alert.signal} />
                  </div>
                  <p className="mt-1.5 font-medium text-card-foreground">{alert.productName}</p>
                  <p className="text-sm text-muted-foreground">
                    {alert.category} · {alert.complaints.length} complaints
                    {investigation ? ` · ${investigation.reference} in progress` : " · not yet investigated"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel
          title="Recent complaints"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/complaints">View all</Link>
            </Button>
          }
        >
          {complaints.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No complaints yet">
              Record the first complaint to start detecting patterns.
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {complaints.slice(0, 6).map((c) => (
                <li key={c.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-mono font-medium text-foreground">{c.reference}</span>
                    <span>{formatDate(c.submitted_on)}</span>
                    <BatchTag>{c.batch_id}</BatchTag>
                  </div>
                  <p className="mt-1 text-sm font-medium text-card-foreground">
                    {c.product_name} · {c.category}
                  </p>
                  <p className="line-clamp-1 text-sm text-muted-foreground">
                    {c.customer_name}: {c.description}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Open investigations"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/investigations">View all</Link>
            </Button>
          }
        >
          {active.length === 0 ? (
            <EmptyState icon={FolderSearch} title="Nothing under investigation">
              Open an investigation from a possible defect alert.
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {active.slice(0, 5).map((i) => (
                <li key={i.id} className="py-3 first:pt-0 last:pb-0">
                  <Link
                    to="/investigations/$id"
                    params={{ id: i.id }}
                    className="block rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-foreground">{i.reference}</span>
                      <StatusBadge status={i.status} />
                    </div>
                    <p className="mt-1 text-sm font-medium text-card-foreground hover:underline">{i.title}</p>
                    <p className="text-xs text-muted-foreground">Opened {formatDate(i.opened_at)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
