import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Activity, ArrowUpRight, ClipboardList, Factory, FolderSearch, History, Package, Radar, ShieldCheck, Sparkles, TriangleAlert } from "lucide-react";
import { BatchTag, SignalBadge, StatusBadge, VerdictBadge } from "@/components/badges";
import { TrendChart } from "@/components/charts";
import { ComplaintFormDialog } from "@/components/complaint-form-dialog";
import { HindsightInsights } from "@/components/ai-panels";
import { EmptyState, PageError, PageHeader, PagePending, Panel, StatCard } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { batchRisks, monthlyStats } from "@/lib/analytics";
import { alertVerdict, detectAlerts, linkedInvestigation } from "@/lib/detection";
import { isActiveStatus, STATUSES, STATUS_LABELS, todayISO, VERIFICATION_LABELS, VERIFICATIONS } from "@/lib/domain";
import { formatDate, formatDateTime } from "@/lib/format";
import { complaintsQuery, investigationsQuery, recentFindingsQuery } from "@/lib/queries";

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
      context.queryClient.ensureQueryData(recentFindingsQuery),
    ]),
  pendingComponent: PagePending,
  errorComponent: PageError,
  component: Dashboard,
});

function Dashboard() {
  const navigate = useNavigate();
  const [alertDismissed, setAlertDismissed] = useState(false);
  const { data: complaints } = useSuspenseQuery(complaintsQuery);
  const { data: investigations } = useSuspenseQuery(investigationsQuery);

  const alerts = detectAlerts(complaints).map((alert) => {
    const investigation = linkedInvestigation(alert, investigations);
    return { alert, investigation, ...alertVerdict(investigation) };
  });
  const unverified = alerts.filter((a) => a.verdict === "unverified");
  const seriousNeedsInvestigation = alerts.filter((a) => a.alert.signal === "high" && a.verdict === "unverified" && (!a.investigation || !isActiveStatus(a.investigation.status)));
  const active = investigations.filter((i) => isActiveStatus(i.status));
  const products = new Set(complaints.map((c) => c.product_name));
  const trend = monthlyStats(complaints, todayISO().slice(0, 7), 6);
  const thisMonth = trend[trend.length - 1]?.count ?? 0;
  const { data: recentFindings } = useSuspenseQuery(recentFindingsQuery);
  const risks = batchRisks(alerts.filter((a) => a.verdict !== "ruled_out").map((a) => a.alert));

  const activity = [
    ...complaints.slice(0, 40).map((c) => ({
      id: `c-${c.id}`,
      at: c.created_at,
      text: `Complaint ${c.reference} recorded for ${c.product_name}`,
    })),
    ...investigations.flatMap((i) => [
      { id: `o-${i.id}`, at: i.opened_at, text: `Investigation ${i.reference} opened: ${i.title}` },
      ...(i.closed_at
        ? [{ id: `x-${i.id}`, at: i.closed_at, text: `Investigation ${i.reference} ${STATUS_LABELS[i.status as keyof typeof STATUS_LABELS]?.toLowerCase() ?? "closed"}` }]
        : []),
    ]),
    ...recentFindings.map((f) => {
      const parent = investigations.find((i) => i.id === f.investigation_id);
      return {
        id: `f-${f.id}`,
        at: f.created_at,
        text: `Finding recorded on ${parent?.reference ?? "an investigation"} by ${f.author_name}`,
      };
    }),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

  return (
    <div className="admin-dashboard-motion">
      <Dialog open={!alertDismissed && seriousNeedsInvestigation.length > 0} onOpenChange={(open) => { if (!open) setAlertDismissed(true); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive"><TriangleAlert className="size-5" /> Serious repeated-issue alert</DialogTitle>
            <DialogDescription>
              Repeated complaints have formed high-strength patterns. These are unverified signals and need an administrator review.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-64 space-y-3 overflow-y-auto">
            {seriousNeedsInvestigation.map((item) => (
              <div key={item.alert.key} className="rounded-lg border p-3">
                <p className="font-semibold text-foreground">{item.alert.productName} · {item.alert.category}</p>
                <p className="mt-1 text-sm text-muted-foreground">{item.alert.complaints.length} related complaints · High signal · Not yet confirmed</p>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAlertDismissed(true)}>Review later</Button>
            <Button onClick={() => void navigate({ to: "/detection" })}>Review alerts</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PageHeader
        title="Dashboard"
        description="What customers are reporting, which patterns need attention and what is being investigated."
        actions={<ComplaintFormDialog />}
      />

      <section className="admin-command-hero">
        <div className="admin-command-orb admin-command-orb-one" />
        <div className="admin-command-orb admin-command-orb-two" />
        <div className="admin-command-copy">
          <span className="admin-command-kicker"><Sparkles className="size-3.5" /> COMPANY QUALITY COMMAND CENTRE</span>
          <h2>See the signals.<br /><span>Protect product quality.</span></h2>
          <p>Bring customer complaints, emerging defect patterns and investigation progress into one clear view.</p>
          <div className="admin-command-actions">
            <Button asChild>
              <Link to="/detection">Review quality alerts <ArrowUpRight className="ml-1 size-4" /></Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/investigations">Open investigations</Link>
            </Button>
          </div>
        </div>
        <div className="admin-command-visual" aria-hidden="true">
          <div className="admin-command-ring admin-command-ring-one" />
          <div className="admin-command-ring admin-command-ring-two" />
          <div className="admin-command-core"><ShieldCheck className="size-10" /></div>
          <div className="admin-command-float admin-command-float-top"><Activity className="size-4" /></div>
          <div className="admin-command-float admin-command-float-bottom"><Radar className="size-4" /></div>
          <span className="admin-command-live"><span /> LIVE QUALITY OVERVIEW</span>
        </div>
        <div className="admin-command-foot">
          <span><ClipboardList className="size-3.5" /> {complaints.length} customer reports recorded</span>
          <span><FolderSearch className="size-3.5" /> {active.length} investigations active</span>
          <span><TriangleAlert className="size-3.5" /> {unverified.length} patterns awaiting review</span>
        </div>
      </section>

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

      <div className="mt-4">
        <HindsightInsights />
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

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="High-risk batches" description="Batches with repeated complaints in a detected pattern. Not a confirmed fault.">
          {risks.length === 0 ? (
            <EmptyState icon={Factory} title="No batch stands out">
              No batch has repeated complaints inside a detected pattern.
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {risks.slice(0, 5).map((r) => (
                <li key={`${r.batchId}-${r.category}`} className="py-3 first:pt-0 last:pb-0">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <BatchTag>{r.batchId}</BatchTag>
                      <span
                        className={
                          r.level === "high"
                            ? "rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive"
                            : "rounded-full bg-signal-soft px-2 py-0.5 text-xs font-semibold text-signal-foreground"
                        }
                      >
                        {r.level === "high" ? "High" : "Elevated"}
                      </span>
                    </div>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {r.count} · {Math.round(r.share * 100)}%
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {r.productName} · {r.category}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Investigation status" description={`${investigations.length} investigations on record.`}>
          <ul className="space-y-2.5">
            {STATUSES.map((status) => {
              const count = investigations.filter((i) => i.status === status).length;
              return (
                <li key={status}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-card-foreground">{STATUS_LABELS[status]}</span>
                    <span className="tabular-nums text-muted-foreground">{count}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-muted">
                    <div
                      className="h-1.5 rounded-full bg-primary"
                      style={{ width: `${investigations.length ? (count / investigations.length) * 100 : 0}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <dl className="mt-4 grid grid-cols-3 gap-2 border-t pt-4 text-center">
            {VERIFICATIONS.map((v) => (
              <div key={v}>
                <dd className="text-xl font-bold tabular-nums text-card-foreground">
                  {investigations.filter((i) => i.verification === v).length}
                </dd>
                <dt className="text-xs text-muted-foreground">{VERIFICATION_LABELS[v]}</dt>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel title="Recent activity">
          {activity.length === 0 ? (
            <EmptyState icon={History} title="No activity yet" />
          ) : (
            <ol className="space-y-3 border-l pl-4">
              {activity.map((a) => (
                <li key={a.id} className="relative">
                  <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-primary ring-4 ring-card" />
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(a.at)}
                  </p>
                  <p className="text-sm text-card-foreground">{a.text}</p>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

    </div>
  );
}
