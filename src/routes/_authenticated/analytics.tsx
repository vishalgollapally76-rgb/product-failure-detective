import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { BarChart3 } from "lucide-react";
import { BatchTrendChart, CategoryDonut, MonthlyBarChart, RankedBars } from "@/components/charts";
import { EmptyState, PageError, PageHeader, PagePending, Panel } from "@/components/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { batchTrends, countBy, monthlyStats } from "@/lib/analytics";
import { todayISO } from "@/lib/domain";
import { complaintsQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => pageMeta("Analytics", "Most reported products, common complaint categories, batch trends and monthly statistics."),
  loader: ({ context }) => context.queryClient.ensureQueryData(complaintsQuery),
  pendingComponent: PagePending,
  errorComponent: PageError,
  component: AnalyticsPage,
});

function AnalyticsPage() {
  const { data: complaints } = useSuspenseQuery(complaintsQuery);
  const endKey = todayISO().slice(0, 7);
  const monthly = monthlyStats(complaints, endKey, 6);
  const trends = batchTrends(complaints, endKey, 6, 5);

  return (
    <>
      <PageHeader title="Analytics" description="Where complaints concentrate: by product, issue, manufacturing batch and month." />
      {complaints.length === 0 ? (
        <EmptyState icon={BarChart3} title="No data to chart yet">
          Analytics appear once complaints are recorded.
        </EmptyState>
      ) : (
        <div className="stagger grid gap-4 lg:grid-cols-2">
          <Panel title="Most reported products" description="Complaints per product, all time.">
            <RankedBars data={countBy(complaints, (c) => c.product_name)} />
          </Panel>
          <Panel title="Common complaint categories" description="Share of complaints by issue category.">
            <CategoryDonut data={countBy(complaints, (c) => c.category)} />
          </Panel>
          <Panel title="Batch-wise complaint trends" description="Monthly complaints for the five most reported batches.">
            <BatchTrendChart batches={trends.batches} rows={trends.rows} />
          </Panel>
          <Panel title="Monthly complaint statistics" description="Complaints received in each of the last six months.">
            <MonthlyBarChart data={monthly} />
          </Panel>
          <Panel title="Month by month" className="lg:col-span-2">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Month</TableHead>
                    <TableHead className="text-right">Complaints</TableHead>
                    <TableHead className="text-right">Products affected</TableHead>
                    <TableHead>Most common issue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {monthly.map((m) => (
                    <TableRow key={m.key}>
                      <TableCell className="font-medium whitespace-nowrap">{m.month}</TableCell>
                      <TableCell className="text-right tabular-nums">{m.count}</TableCell>
                      <TableCell className="text-right tabular-nums">{m.products}</TableCell>
                      <TableCell className="whitespace-nowrap">{m.topCategory}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}