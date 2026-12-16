import type { ReactNode } from "react";
import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { AlertTriangle, ArrowUpRight, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="page-heading mb-7 flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-primary/75">Quality intelligence</p>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{title}</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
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
    <section className={cn("group/panel relative overflow-hidden rounded-2xl border border-border/80 bg-card p-4 shadow-card sm:p-5", className)}>
      <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-primary/25 to-transparent" />
      {title ? (
        <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-tight text-card-foreground sm:text-base">{title}</h2>
            {description ? <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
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
  tone?: "primary" | "signal" | "success";
}) {
  const tones = {
    primary: "bg-primary-soft text-primary ring-primary/10",
    signal: "bg-signal-soft text-signal-foreground ring-signal/15",
    success: "bg-success-soft text-success-foreground ring-success/15",
  };
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card p-4 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg sm:p-5">
      <div className="pointer-events-none absolute -right-8 -top-8 size-24 rounded-full bg-primary/5 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
      <div className="relative flex items-center justify-between gap-3">
        <p className="min-w-0 text-xs font-semibold tracking-wide text-muted-foreground sm:text-sm">{label}</p>
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl ring-1 transition-transform duration-300 group-hover:scale-105", tones[tone])}>
          <Icon className="size-[18px]" />
        </span>
      </div>
      <p className="relative mt-4 text-3xl font-extrabold tracking-tight tabular-nums text-card-foreground sm:text-[2rem]">{value}</p>
      <p className="relative mt-1 text-xs text-muted-foreground">{hint}</p>
      <ArrowUpRight className="absolute bottom-4 right-4 size-4 text-muted-foreground/30 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary/70" />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-muted/25 px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-primary/8 text-primary ring-1 ring-primary/10">
        <Icon className="size-5" />
      </span>
      <p className="mt-3 font-semibold text-foreground">{title}</p>
      {children ? <div className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">{children}</div> : null}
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
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-2xl" />
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}

export function PageError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return (
    <div role="alert" className="mx-auto mt-10 max-w-md rounded-2xl border bg-card p-6 text-center shadow-card">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" />
      </span>
      <h2 className="mt-3 text-lg font-semibold">This page didn't load</h2>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      <Button className="mt-5" onClick={() => { void router.invalidate(); reset(); }}>
        Try again
      </Button>
    </div>
  );
}
