import type { ReactNode } from "react";
import { TriageBlock } from "@/components/ai-panels";
import { BatchTag, SampleTag } from "@/components/badges";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { parseStoredTriage } from "@/lib/ai-analysis";
import { findSimilarComplaints } from "@/lib/detection";
import type { Complaint } from "@/lib/domain";
import { formatDate } from "@/lib/format";

function Row({ c, onSelect, extra }: { c: Complaint; onSelect: (c: Complaint) => void; extra?: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(c)}
        className="w-full rounded-lg border bg-card p-3 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="font-mono font-medium text-foreground">{c.reference}</span>
          <span>{formatDate(c.submitted_on)}</span>
          <BatchTag>{c.batch_id}</BatchTag>
          <SampleTag show={c.is_sample} />
          {extra}
        </div>
        <p className="mt-1 text-sm font-medium text-foreground">
          {c.product_name} · {c.category}
        </p>
        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{c.description}</p>
      </button>
    </li>
  );
}

function Group({ title, empty, children, count }: { title: string; empty: string; children: ReactNode; count: number }) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-foreground">
        {title} <span className="font-normal text-muted-foreground">({count})</span>
      </h3>
      {count === 0 ? <p className="mt-1.5 text-sm text-muted-foreground">{empty}</p> : <ul className="mt-2 space-y-2">{children}</ul>}
    </section>
  );
}

export function ComplaintDetailSheet({
  complaint,
  all,
  onSelect,
  onClose,
}: {
  complaint: Complaint | null;
  all: Complaint[];
  onSelect: (c: Complaint) => void;
  onClose: () => void;
}) {
  const sameCustomer = complaint
    ? all.filter((c) => c.id !== complaint.id && c.customer_name.toLowerCase() === complaint.customer_name.toLowerCase())
    : [];
  const sameBatch = complaint ? all.filter((c) => c.id !== complaint.id && c.batch_id === complaint.batch_id) : [];
  const similar = complaint ? findSimilarComplaints(complaint, all) : [];
  const triage = complaint ? parseStoredTriage(complaint.ai_triage) : null;

  return (
    <Sheet open={complaint !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {complaint ? (
          <>
            <SheetHeader>
              <SheetTitle>
                <span className="font-mono">{complaint.reference}</span> · {complaint.customer_name}
              </SheetTitle>
              <SheetDescription>
                Submitted {formatDate(complaint.submitted_on)} ·{" "}
                {complaint.is_sample ? "fictional sample record" : "real submission"} ·{" "}
                {complaint.memory_synced_at ? "saved to Hindsight memory" : "not yet in Hindsight memory"}
              </SheetDescription>
            </SheetHeader>
            <div className="mt-5 space-y-6">
              <dl className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-3.5 text-sm">
                <div className="col-span-2">
                  <dt className="text-xs text-muted-foreground">Product</dt>
                  <dd className="font-medium">{complaint.product_name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Batch ID</dt>
                  <dd className="mt-0.5">
                    <BatchTag>{complaint.batch_id}</BatchTag>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Issue category</dt>
                  <dd className="font-medium">{complaint.category}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-muted-foreground">Description</dt>
                  <dd className="mt-0.5 leading-relaxed">{complaint.description}</dd>
                </div>
              </dl>

              {triage ? <TriageBlock triage={triage} /> : null}

              <Group
                title="Complaint history for this customer"
                count={sameCustomer.length}
                empty="No earlier or later complaints from this customer."
              >
                {sameCustomer.map((c) => (
                  <Row key={c.id} c={c} onSelect={onSelect} />
                ))}
              </Group>
              <Group
                title="Other complaints from this batch"
                count={sameBatch.length}
                empty="No other complaints recorded for this batch."
              >
                {sameBatch.map((c) => (
                  <Row key={c.id} c={c} onSelect={onSelect} />
                ))}
              </Group>
              <Group
                title="Complaints with similar wording"
                count={similar.length}
                empty="No complaints with closely matching wording."
              >
                {similar.map(({ complaint: c, score }) => (
                  <Row
                    key={c.id}
                    c={c}
                    onSelect={onSelect}
                    extra={<span className="inline-flex items-center gap-1.5 font-medium text-primary">
                      <span className="inline-block h-1 w-10 overflow-hidden rounded-full bg-muted">
                        <span
                          className="block h-1 rounded-full bg-gradient-to-r from-primary to-teal"
                          style={{ width: `${Math.round(score * 100)}%` }}
                        />
                      </span>
                      {Math.round(score * 100)}%
                    </span>}
                  />
                ))}
              </Group>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
