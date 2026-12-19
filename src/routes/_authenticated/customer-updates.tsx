import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { BellRing, Send } from "lucide-react";
import { toast } from "sonner";
import { BatchTag } from "@/components/badges";
import { EmptyState, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { complaintsQuery, complaintUpdatesQuery, createComplaintUpdate } from "@/lib/queries";
import { formatDateTime } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/customer-updates")({
  head: () => pageMeta("Customer updates", "Publish customer-facing progress updates for complaints."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(complaintsQuery),
      context.queryClient.ensureQueryData(complaintUpdatesQuery),
    ]);
  },
  component: CustomerUpdatesPage,
});

function CustomerUpdatesPage() {
  const queryClient = useQueryClient();
  const { data: complaints } = useSuspenseQuery(complaintsQuery);
  const { data: updates } = useSuspenseQuery(complaintUpdatesQuery);
  const [complaintId, setComplaintId] = useState("");
  const [kind, setKind] = useState("under_review");
  const [message, setMessage] = useState("");
  const [visible, setVisible] = useState(true);
  const selected = complaints.find((item) => item.id === complaintId);
  const create = useMutation({
    mutationFn: createComplaintUpdate,
    onSuccess: async () => {
      setMessage("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["complaint-updates"] }),
        queryClient.invalidateQueries({ queryKey: ["customer-complaint-updates"] }),
      ]);
      toast.success(visible ? "Customer update published" : "Internal update saved");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save update."),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!selected || message.trim().length < 3) return;
    create.mutate({
      complaint_id: selected.id,
      update_type: kind as "under_review" | "more_information" | "in_progress" | "resolved" | "general",
      message: message.trim(),
      customer_visible: visible,
    });
  };

  return (
    <>
      <PageHeader title="Customer updates" description="Publish clear progress messages against individual complaints. Internal updates remain hidden from customers." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel title="Post an update" description="Only administrators can publish updates. Customers can read only messages marked visible.">
          {complaints.length === 0 ? (
            <EmptyState icon={BellRing} title="No complaints to update">A customer must submit a complaint first.</EmptyState>
          ) : (
            <form onSubmit={submit} className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="complaint">Complaint</Label>
                <Select value={complaintId} onValueChange={setComplaintId}>
                  <SelectTrigger id="complaint"><SelectValue placeholder="Choose a complaint" /></SelectTrigger>
                  <SelectContent>
                    {complaints.map((item) => (
                      <SelectItem key={item.id} value={item.id}>{item.reference} · {item.customer_name} · {item.product_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selected ? <p className="text-xs text-muted-foreground">{selected.category} · <BatchTag>{selected.batch_id}</BatchTag></p> : null}
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="update-kind">Update type</Label>
                <Select value={kind} onValueChange={setKind}>
                  <SelectTrigger id="update-kind"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="under_review">Under review</SelectItem>
                    <SelectItem value="more_information">More information requested</SelectItem>
                    <SelectItem value="in_progress">Investigation in progress</SelectItem>
                    <SelectItem value="resolved">Resolution update</SelectItem>
                    <SelectItem value="general">General update</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="message">Message</Label>
                <Textarea id="message" value={message} onChange={(event) => setMessage(event.target.value)} rows={5} maxLength={2000} placeholder="Write a clear update for the customer..." />
                <p className="text-xs text-muted-foreground">{message.length}/2000 characters</p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={visible} onCheckedChange={(value) => setVisible(value === true)} />
                Visible to the customer
              </label>
              <Button type="submit" disabled={!selected || message.trim().length < 3 || create.isPending}>
                <Send className="size-4" /> {create.isPending ? "Saving..." : visible ? "Publish customer update" : "Save internal update"}
              </Button>
            </form>
          )}
        </Panel>
        <Panel title="Recent updates" description="Newest messages first. Visibility is enforced by database row-level security.">
          {updates.length === 0 ? (
            <EmptyState icon={BellRing} title="No updates recorded yet">Customer-facing progress messages will appear here.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {updates.map((update) => {
                const complaint = complaints.find((item) => item.id === update.complaint_id);
                return (
                  <li key={update.id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-mono text-xs font-semibold">{complaint?.reference ?? "Complaint"}</p>
                      <span className="rounded-full border px-2 py-0.5 text-xs">{update.customer_visible ? "Customer-visible" : "Internal only"}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium">{complaint?.customer_name ?? "Customer"} · {complaint?.product_name ?? "Product"}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{update.message}</p>
                    <p className="mt-2 text-xs text-muted-foreground">{formatDateTime(update.created_at)}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
