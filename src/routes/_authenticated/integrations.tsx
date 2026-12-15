import { createFileRoute } from "@tanstack/react-router";
import { Brain, Sparkles, Workflow, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/page";
import { INTEGRATIONS, type IntegrationStatus } from "@/lib/integrations/providers";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/integrations")({
  head: () => pageMeta("Integrations", "Which analysis and memory services are connected to this workspace."),
  component: IntegrationsPage,
});

const icons: Record<IntegrationStatus["id"], LucideIcon> = { rules: Workflow, hindsight: Brain, groq: Sparkles };

function IntegrationsPage() {
  return (
    <>
      <PageHeader
        title="Integrations"
        description="What powers the analysis today and what is planned. Nothing is shown as connected unless it really is."
      />
      <ul className="grid gap-4 lg:grid-cols-3">
        {INTEGRATIONS.map((item) => {
          const Icon = icons[item.id];
          return (
            <li key={item.id} className="flex flex-col rounded-xl border bg-card p-5 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <span className="grid size-10 place-items-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="size-5" />
                </span>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    item.connected ? "bg-success-soft text-success-foreground" : "bg-muted text-muted-foreground",
                  )}
                >
                  {item.connected ? "Active" : "Not connected"}
                </span>
              </div>
              <h2 className="mt-4 text-base font-semibold text-card-foreground">{item.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{item.role}</p>
              <p className="mt-4 border-t pt-4 text-sm text-card-foreground">{item.whenConnected}</p>
            </li>
          );
        })}
      </ul>
    </>
  );
}
