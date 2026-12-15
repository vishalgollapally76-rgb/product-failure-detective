import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { FolderSearch } from "lucide-react";
import { BatchTag, SampleTag, StatusBadge, VerdictBadge } from "@/components/badges";
import { EmptyState, PageError, PageHeader, PagePending } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { alertVerdict } from "@/lib/detection";
import { isActiveStatus } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { investigationsQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/investigations/")({
  head: () => pageMeta("Investigations", "Track investigations into possible defects, their findings, status and outcomes."),
  loader: ({ context }) => context.queryClient.ensureQueryData(investigationsQuery),
  pendingComponent: PagePending,
  errorComponent: PageError,
  component: InvestigationsPage,
});

function InvestigationsPage() {
  const { data: investigations } = useSuspenseQuery(investigationsQuery);
  const [tab, setTab] = useState("active");
  const rows = investigations.filter((i) =>
    tab === "all" ? true : tab === "active" ? isActiveStatus(i.status) : !isActiveStatus(i.status),
  );

  return (
    <>
      <PageHeader
        title="Investigations"
        description="Each investigation follows one possible defect from first evidence to recorded outcome."
        actions={
          <Button asChild variant="outline">
            <Link to="/detection">View possible defects</Link>
          </Button>
        }
      />
      <Tabs value={tab} onValueChange={setTab} className="mb-4">
        <TabsList>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="done">Resolved &amp; closed</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>

      {rows.length === 0 ? (
        <EmptyState icon={FolderSearch} title="No investigations here">
          Open one from a possible defect alert on the Defect detection page.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {rows.map((i) => {
            const { verdict, label } = alertVerdict(i);
            return (
              <li key={i.id}>
                <Link
                  to="/investigations/$id"
                  params={{ id: i.id }}
                  className="block h-full rounded-xl border bg-card p-4 shadow-card transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden sm:p-5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium text-foreground">{i.reference}</span>
                    <StatusBadge status={i.status} />
                    <VerdictBadge verdict={verdict} label={label} />
                    <SampleTag show={i.is_sample} />
                  </div>
                  <h2 className="mt-2.5 text-base font-semibold text-card-foreground">{i.title}</h2>
                  <p className="text-sm text-muted-foreground">
                    {i.product_name} · {i.category}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {i.batch_ids.map((b) => (
                      <BatchTag key={b}>{b}</BatchTag>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Opened {formatDate(i.opened_at)} · updated {formatDate(i.updated_at)}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
