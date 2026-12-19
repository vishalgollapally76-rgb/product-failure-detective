import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { supabase } from "@/integrations/supabase/client";

// The session lives in the browser, so this subtree renders on the client only.
// The database role function is the source of truth; email and client state never grant admin access.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) throw redirect({ to: "/auth" });

    const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
      _user_id: authData.user.id,
      _role: "admin",
    });

    // Fail closed if role verification is unavailable. Do not render either workspace
    // with an unverified role.
    if (roleError || typeof isAdmin !== "boolean") {
      throw redirect({ to: "/auth" });
    }

    if (isAdmin && location.pathname === "/customer") {
      throw redirect({ to: "/dashboard" });
    }
    if (!isAdmin && location.pathname !== "/customer") {
      throw redirect({ to: "/customer" });
    }

    const meta = authData.user.user_metadata as Record<string, unknown>;
    const fullName = meta["full_name"] ?? meta["name"];
    return {
      isAdmin,
      userName: typeof fullName === "string" && fullName.trim() ? fullName : (authData.user.email ?? "Customer"),
    };
  },
  component: AppLayout,
});

function AppLayout() {
  const { userName, isAdmin } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut({ scope: "local" });
    await navigate({ to: "/auth", replace: true });
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar userName={userName} isAdmin={isAdmin} onSignOut={() => void signOut()} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/85 px-3 backdrop-blur-sm sm:px-5">
            <SidebarTrigger aria-label="Toggle navigation" />
            <span className="truncate text-sm font-semibold text-foreground">Product Failure Detective</span>
          </header>
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
