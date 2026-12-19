import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Users, ClipboardList } from "lucide-react";
import { EmptyState, PageHeader, Panel } from "@/components/page";
import { BatchTag } from "@/components/badges";
import { complaintsQuery } from "@/lib/queries";
import { formatDate } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/customers")({
  head: () => pageMeta("Customer directory", "Review customers represented in submitted complaint records."),
  loader: ({ context }) => context.queryClient.ensureQueryData(complaintsQuery),
  component: CustomersPage,
});

function CustomersPage() {
  const { data: complaints } = useSuspenseQuery(complaintsQuery);
  const customers = [...complaints.reduce((map, complaint) => {
    const key = complaint.created_by ?? "unlinked:" + complaint.customer_name.toLowerCase();
    const existing = map.get(key) ?? {
      key,
      name: complaint.customer_name,
      complaintCount: 0,
      latest: complaint,
      products: new Set<string>(),
    };
    existing.complaintCount += 1;
    existing.products.add(complaint.product_name);
    if (complaint.submitted_on > existing.latest.submitted_on) existing.latest = complaint;
    map.set(key, existing);
    return map;
  }, new Map<string, { key: string; name: string; complaintCount: number; latest: (typeof complaints)[number]; products: Set<string> }>()).values()]
    .sort((a, b) => b.complaintCount - a.complaintCount || a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader title="Customer directory" description="A view of customers represented in real complaint records. Account credentials and private profile data are not exposed here." />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Panel title="Customers represented" description="Distinct customer accounts or unlinked historical records">
          <p className="text-3xl font-bold tabular-nums">{customers.length}</p>
        </Panel>
        <Panel title="Submitted complaints" description="Non-sample complaints visible to the administrator">
          <p className="text-3xl font-bold tabular-nums">{complaints.length}</p>
        </Panel>
      </div>
      <Panel title="Customer complaint history" description="Select a customer record to review their reported products and latest complaint.">
        {customers.length === 0 ? (
          <EmptyState icon={Users} title="No customer records yet">Customer records appear after real complaints are submitted.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b text-xs text-muted-foreground"><th className="px-3 py-3 font-medium">Customer</th><th className="px-3 py-3 font-medium">Complaints</th><th className="px-3 py-3 font-medium">Products</th><th className="px-3 py-3 font-medium">Latest report</th><th className="px-3 py-3 font-medium">Reference</th></tr></thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.key} className="border-b last:border-0">
                    <td className="px-3 py-3 font-medium">{customer.name}</td>
                    <td className="px-3 py-3 tabular-nums">{customer.complaintCount}</td>
                    <td className="px-3 py-3">{customer.products.size}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{formatDate(customer.latest.submitted_on)}</td>
                    <td className="px-3 py-3 font-mono text-xs"><span className="inline-flex items-center gap-1"><ClipboardList className="size-3" />{customer.latest.reference}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <p className="mt-3 text-xs text-muted-foreground">This directory is complaint-based, not a full user-account administration console. It does not expose email addresses, authentication details or allow account deletion.</p>
    </>
  );
}
