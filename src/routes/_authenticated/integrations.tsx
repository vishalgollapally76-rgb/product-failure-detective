import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Brain, RefreshCw, Sparkles, Workflow, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getIntegrationStatus } from "@/lib/ai.functions";
import type { ServiceStatus } from "@/lib/ai.server";
import { INTEGRATIONS, type IntegrationId } from "@/lib/integrations/providers";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/integrations")({
  head: () => pageMeta("Integrations", "Which analysis and memory services are connected to this workspace."),
  component: IntegrationsPage,
});

const icons: Record<IntegrationId, LucideIcon> = { rules: Workflow, hindsight: Brain, groq: Sparkles };
const badges: Record<ServiceStatus["state"], { label: string; className: string }> = {
  connected: { label: "Connected", className: "bg-success-soft text-success-foreground" },
  not_connected: { label: "Not connected", className: "bg-muted text-muted-foreground" },
  error: { label: "Connection problem", className: "bg-critical-soft text-critical-foreground" },
};

function IntegrationsPage() {
  const fetchStatus = useServerFn(getIntegrationStatus);
  const status = useQuery({ queryKey: ["integration-status"], queryFn: () => fetchStatus(), staleTime: 30_000 });

  const stateOf = (id: IntegrationId): ServiceStatus | undefined =>
    id === "rules" ? { state: "connected", detail: "Runs inside the app; no account needed." } : status.data?.[id];

  return (
    <>
      <PageHeader
        title="Integrations"
        description="What powers the analysis. Each status below comes from a live check, so nothing is shown as connected unless it really is."
        actions={
          <Button variant="outline" disabled={status.isFetching} onClick={() => void status.refetch()}>
            <RefreshCw className={cn(status.isFetching && "animate-spin")} /> Check again
          </Button>
        }
      />
      {status.isError ? (
        <p role="alert" className="mb-4 rounded-lg bg-critical-soft p-3 text-sm font-medium text-critical-foreground">
          The connection check could not run. Please try again.
        </p>
      ) : null}
      <ul className="stagger grid gap-4 lg:grid-cols-3">
        {INTEGRATIONS.map((item) => {
          const Icon = icons[item.id];
          const state = stateOf(item.id);
          return (
            <li key={item.id} className="card-hover flex flex-col rounded-xl border bg-card p-5 shadow-card" data-testid={`integration-${item.id}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="grid size-10 place-items-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="size-5" />
                </span>
                {state ? (
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", badges[state.state].className)}>
                    {item.id === "rules" ? "Active" : badges[state.state].label}
                  </span>
                ) : status.isError ? (
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">Unknown</span>
                ) : (
                  <Skeleton className="h-5 w-24 rounded-full" />
                )}
              </div>
              <h2 className="mt-4 font-display text-base font-semibold text-card-foreground">{item.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{item.role}</p>
              <p className="mt-4 border-t pt-4 text-sm text-card-foreground">{item.detail}</p>
              {state ? <p className="mt-2 text-xs text-muted-foreground">{state.detail}</p> : null}
            </li>
          );
        })}
      </ul>
      <p className="mt-5 text-sm text-muted-foreground">
        See what has been remembered, and ask memory a question, on the{" "}
        <Link to="/memory" className="font-medium text-primary underline">
          Memory page
        </Link>
        .
      </p>
    </>
  );
}
