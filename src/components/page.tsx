import type { ReactNode } from "react";
import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { AlertTriangle, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold text-foreground sm:text-[1.75rem]">{title}</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border bg-card shadow-card", className)}>
      {title ? (
        <div className="flex items-start justify-between gap-3 border-b px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-card-foreground">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "primary",
}: {
  label: string;
  value: number;
  hint: string;
  icon: LucideIcon;
  tone?: "primary" | "signal" | "success" | "critical";
}) {
  const tones = {
    primary: "bg-primary-soft text-primary",
    signal: "bg-signal-soft text-signal-foreground",
    success: "bg-success-soft text-success-foreground",
    critical: "bg-critical-soft text-critical-foreground",
  };
  return (
    <div className="card-hover rounded-xl border bg-card shadow-card">
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="pt-0.5 text-[13px] font-medium text-muted-foreground">{label}</p>
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", tones[tone])}>
            <Icon className="size-4" />
          </span>
        </div>
        <p className="mt-2 font-display text-[2rem] leading-none font-bold tabular-nums text-card-foreground">{value}</p>
        <p className="mt-2 border-t pt-2 text-xs text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed bg-card/60 px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-xl bg-gradient-to-br from-primary-soft to-accent text-primary">
        <Icon className="size-5.5" />
      </span>
      <p className="mt-4 font-display font-semibold text-foreground">{title}</p>
      {children ? <div className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">{children}</div> : null}
    </div>
  );
}

export function PagePending() {
  return (
    <div role="status" aria-label="Loading" className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-xl" />
      <Skeleton className="h-56 rounded-xl" />
    </div>
  );
}

export function PageError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return (
    <div role="alert" className="mx-auto mt-10 max-w-md rounded-xl border bg-card p-6 text-center shadow-pop">
      <span className="mx-auto grid size-11 place-items-center rounded-full bg-critical-soft text-critical-foreground">
        <AlertTriangle className="size-5" />
      </span>
      <h2 className="mt-3 font-display text-lg font-semibold">This page didn't load</h2>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      <Button className="mt-5" onClick={() => {
        void router.invalidate();
        reset();
      }}>
        Try again
      </Button>
    </div>
  );
}
