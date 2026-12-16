import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ClipboardList, Search } from "lucide-react";
import { BatchTag, SampleTag } from "@/components/badges";
import { ComplaintDetailSheet } from "@/components/complaint-detail-sheet";
import { ComplaintFormDialog } from "@/components/complaint-form-dialog";
import { EmptyState, PageError, PageHeader, PagePending } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATEGORIES, type Complaint } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { complaintsQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

type Search = { q?: string; category?: string; product?: string };
const ALL = "all";

export const Route = createFileRoute("/_authenticated/complaints")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const out: Search = {};
    const q = s["q"];
    const category = s["category"];
    const product = s["product"];
    if (typeof q === "string" && q) out.q = q;
    if (typeof category === "string" && category) out.category = category;
    if (typeof product === "string" && product) out.product = product;
    return out;
  },
  head: () => pageMeta("Customer complaints", "Record, search and review customer complaints and their history."),
  loader: ({ context }) => context.queryClient.ensureQueryData(complaintsQuery),
  pendingComponent: PagePending,
  errorComponent: PageError,
  component: ComplaintsPage,
});

function ComplaintsPage() {
  const { data: complaints } = useSuspenseQuery(complaintsQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [selected, setSelected] = useState<Complaint | null>(null);

  const setParam = (key: keyof Search, value: string) =>
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next = { ...prev };
        if (value) next[key] = value;
        else delete next[key];
        return next;
      },
    });

  const products = [...new Set(complaints.map((c) => c.product_name))].sort();
  const needle = (search.q ?? "").trim().toLowerCase();
  const rows = complaints.filter(
    (c) =>
      (!search.category || c.category === search.category) &&
      (!search.product || c.product_name === search.product) &&
      (!needle ||
        [c.reference, c.customer_name, c.product_name, c.batch_id, c.description].some((v) => v.toLowerCase().includes(needle))),
  );
  const filtered = Boolean(needle || search.category || search.product);

  return (
    <>
      <PageHeader
        title="Customer complaints"
        description="Every complaint on record. Open one to see the customer's history, the rest of its batch and similar reports."
        actions={<ComplaintFormDialog />}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_240px]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search complaints"
            placeholder="Search customer, product, batch or text"
            className="bg-card pl-9"
            value={search.q ?? ""}
            onChange={(e) => setParam("q", e.target.value)}
          />
        </div>
        <Select value={search.category ?? ALL} onValueChange={(v) => setParam("category", v === ALL ? "" : v)}>
          <SelectTrigger aria-label="Filter by issue category" className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All categories</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={search.product ?? ALL} onValueChange={(v) => setParam("product", v === ALL ? "" : v)}>
          <SelectTrigger aria-label="Filter by product" className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All products</SelectItem>
            {products.map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
        Showing {rows.length} of {complaints.length} complaints · {complaints.filter((c) => c.is_sample).length} are fictional sample
        records, marked "Sample"
      </p>

      {rows.length === 0 ? (
        <EmptyState icon={ClipboardList} title={filtered ? "No complaints match these filters" : "No complaints yet"}>
          {filtered ? (
            <Button variant="outline" size="sm" className="mt-2" onClick={() => void navigate({ to: ".", search: {}, replace: true })}>
              Clear filters
            </Button>
          ) : (
            "Record the first complaint to start detecting patterns."
          )}
        </EmptyState>
      ) : (
        <>
          {/* Phones: stacked cards */}
          <ul className="space-y-3 md:hidden">
            {rows.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setSelected(c)}
                  className="card-hover w-full rounded-xl border bg-card p-4 text-left shadow-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-mono font-medium text-foreground">{c.reference}</span>
                    <span>{formatDate(c.submitted_on)}</span>
                    <BatchTag>{c.batch_id}</BatchTag>
                    <SampleTag show={c.is_sample} />
                  </div>
                  <p className="mt-1.5 font-medium text-card-foreground">{c.product_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {c.category} · {c.customer_name}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm text-card-foreground">{c.description}</p>
                </button>
              </li>
            ))}
          </ul>

          {/* Larger screens: table */}
          <div className="hidden overflow-x-auto rounded-xl border bg-card shadow-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ref</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Batch ID</TableHead>
                  <TableHead>Issue category</TableHead>
                  <TableHead className="hidden xl:table-cell">Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => (
                  <TableRow
                    key={c.id}
                    tabIndex={0}
                    className="cursor-pointer transition-colors hover:bg-muted/50"
                    onClick={() => setSelected(c)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setSelected(c);
                    }}
                  >
                    <TableCell className="font-mono text-xs font-medium whitespace-nowrap">
                      {c.reference} <SampleTag show={c.is_sample} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(c.submitted_on)}</TableCell>
                    <TableCell className="whitespace-nowrap">{c.customer_name}</TableCell>
                    <TableCell className="font-medium">{c.product_name}</TableCell>
                    <TableCell>
                      <BatchTag>{c.batch_id}</BatchTag>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{c.category}</TableCell>
                    <TableCell className="hidden max-w-xs truncate text-muted-foreground xl:table-cell">{c.description}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <ComplaintDetailSheet complaint={selected} all={complaints} onSelect={setSelected} onClose={() => setSelected(null)} />
    </>
  );
}
