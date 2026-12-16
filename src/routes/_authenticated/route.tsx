import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { supabase } from "@/integrations/supabase/client";

// The session lives in the browser, so this subtree renders on the client only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const meta = data.user.user_metadata as Record<string, unknown>;
    const fullName = meta["full_name"] ?? meta["name"];
    return {
      userName: typeof fullName === "string" && fullName.trim() ? fullName : (data.user.email ?? "Team member"),
    };
  },
  component: AppLayout,
});

function AppLayout() {
  const { userName } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar userName={userName} onSignOut={() => void signOut()} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border/70 bg-background/80 px-3 backdrop-blur-xl sm:px-6">
            <SidebarTrigger aria-label="Toggle navigation" className="rounded-xl transition-colors hover:bg-primary/8" />
            <div className="min-w-0 flex-1">
              <span className="block truncate text-xs font-bold tracking-tight text-foreground sm:text-sm">Product Failure Detective</span>
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground sm:block">Product quality intelligence</span>
            </div>
            <div className="hidden items-center gap-2 rounded-full border border-border/80 bg-card/80 px-3 py-1.5 text-[10px] font-semibold text-muted-foreground shadow-sm sm:flex">
              <span className="size-1.5 rounded-full bg-success" />
              Workspace
            </div>
          </header>
          <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8 xl:px-9">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
