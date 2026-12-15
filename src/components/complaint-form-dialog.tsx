import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, complaintSchema, todayISO } from "@/lib/domain";
import { createComplaint } from "@/lib/queries";

type Fields = "customer_name" | "product_name" | "batch_id" | "category" | "description" | "submitted_on";
const empty = (): Record<Fields, string> => ({
  customer_name: "",
  product_name: "",
  batch_id: "",
  category: "",
  description: "",
  submitted_on: todayISO(),
});

export function ComplaintFormDialog({ products, batches }: { products: string[]; batches: string[] }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});

  const mutation = useMutation({
    mutationFn: createComplaint,
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ["complaints"] });
      toast.success(`Complaint ${saved.reference} recorded`);
      setValues(empty());
      setErrors({});
      setOpen(false);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The complaint could not be saved."),
  });

  const set = (field: Fields, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => {
      const next = { ...e };
      delete next[field];
      return next;
    });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = complaintSchema.safeParse(values);
    if (!parsed.success) {
      const next: Partial<Record<Fields, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as Fields | undefined;
        if (field && !next[field]) next[field] = issue.message;
      }
      setErrors(next);
      return;
    }
    mutation.mutate(parsed.data);
  };

  const error = (field: Fields) =>
    errors[field] ? (
      <p id={`${field}-error`} className="text-xs font-medium text-destructive">
        {errors[field]}
      </p>
    ) : null;
  const aria = (field: Fields) => ({
    "aria-invalid": Boolean(errors[field]),
    ...(errors[field] ? { "aria-describedby": `${field}-error` } : {}),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus /> New complaint
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record a customer complaint</DialogTitle>
          <DialogDescription>
            Saved complaints are included in defect detection and analytics straight away.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="customer_name">Customer name</Label>
            <Input
              id="customer_name"
              value={values.customer_name}
              onChange={(e) => set("customer_name", e.target.value)}
              maxLength={100}
              {...aria("customer_name")}
            />
            {error("customer_name")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="product_name">Product name</Label>
              <Input
                id="product_name"
                list="product-options"
                value={values.product_name}
                onChange={(e) => set("product_name", e.target.value)}
                maxLength={100}
                {...aria("product_name")}
              />
              <datalist id="product-options">
                {products.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
              {error("product_name")}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="batch_id">Manufacturing batch ID</Label>
              <Input
                id="batch_id"
                list="batch-options"
                className="font-mono"
                placeholder="e.g. AB-2609-C"
                value={values.batch_id}
                onChange={(e) => set("batch_id", e.target.value.toUpperCase())}
                maxLength={40}
                {...aria("batch_id")}
              />
              <datalist id="batch-options">
                {batches.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
              {error("batch_id")}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="category">Issue category</Label>
              <Select value={values.category} onValueChange={(v) => set("category", v)}>
                <SelectTrigger id="category" {...aria("category")}>
                  <SelectValue placeholder="Choose a category" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {error("category")}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="submitted_on">Submission date</Label>
              <Input
                id="submitted_on"
                type="date"
                max={todayISO()}
                value={values.submitted_on}
                onChange={(e) => set("submitted_on", e.target.value)}
                {...aria("submitted_on")}
              />
              {error("submitted_on")}
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="description">Complaint description</Label>
            <Textarea
              id="description"
              rows={4}
              placeholder="What happened, in the customer's words"
              value={values.description}
              onChange={(e) => set("description", e.target.value)}
              maxLength={2000}
              {...aria("description")}
            />
            {error("description")}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="animate-spin" /> : null}
              Save complaint
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
