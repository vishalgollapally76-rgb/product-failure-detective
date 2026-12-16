import { cn } from "@/lib/utils";
import type { AlertVerdict, SignalStrength } from "@/lib/detection";
import { STATUS_LABELS, type InvestigationStatus } from "@/lib/domain";

const base =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap";

export function SignalBadge({ signal }: { signal: SignalStrength }) {
  const styles: Record<SignalStrength, string> = {
    high: "bg-critical-soft text-critical-foreground",
    medium: "bg-signal-soft text-signal-foreground",
    low: "bg-muted text-muted-foreground",
  };
  const labels: Record<SignalStrength, string> = { high: "Strong signal", medium: "Moderate signal", low: "Weak signal" };
  return <span className={cn(base, styles[signal])}>{labels[signal]}</span>;
}

export function VerdictBadge({ verdict, label }: { verdict: AlertVerdict; label: string }) {
  const styles: Record<AlertVerdict, string> = {
    unverified: "border border-signal/40 bg-signal-soft text-signal-foreground",
    confirmed: "bg-critical-soft text-critical-foreground",
    ruled_out: "bg-success-soft text-success-foreground",
  };
  return <span className={cn(base, styles[verdict])}>{label}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<InvestigationStatus, string> = {
    open: "bg-primary-soft text-primary",
    in_progress: "bg-signal-soft text-signal-foreground",
    resolved: "bg-success-soft text-success-foreground",
    closed: "bg-muted text-muted-foreground",
  };
  const key = (status in styles ? status : "open") as InvestigationStatus;
  return (
    <span className={cn(base, styles[key])}>
      <span className="size-1.5 rounded-full bg-current" />
      {STATUS_LABELS[key]}
    </span>
  );
}

export function BatchTag({ children }: { children: string }) {
  return (
    <span className="inline-flex rounded-md border bg-muted/60 px-1.5 py-0.5 font-mono text-xs text-foreground whitespace-nowrap">
      {children}
    </span>
  );
}

/** Marks fictional demonstration records so they are never mistaken for real submissions. */
export function SampleTag({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span
      title="Fictional sample record for demonstration"
      className="inline-flex rounded-md border border-dashed border-muted-foreground/50 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground whitespace-nowrap"
    >
      Sample
    </span>
  );
}
