import { Link, useRouterState } from "@tanstack/react-router";
import { Activity, BarChart3, Brain, ClipboardList, FolderSearch, LayoutDashboard, LogOut, Plug, Radar } from "lucide-react";
import { BrandMark } from "@/components/brand";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const items = [
  { title: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { title: "Complaints", to: "/complaints", icon: ClipboardList },
  { title: "Defect detection", to: "/detection", icon: Radar },
  { title: "Investigations", to: "/investigations", icon: FolderSearch },
  { title: "Analytics", to: "/analytics", icon: BarChart3 },
  { title: "Memory", to: "/memory", icon: Brain },
  { title: "Integrations", to: "/integrations", icon: Plug },
] as const;

export function AppSidebar({ userName, onSignOut }: { userName: string; onSignOut: () => void }) {
  const { setOpenMobile } = useSidebar();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border/80">
      <SidebarHeader className="px-3 pb-3 pt-4">
        <div className="flex items-center gap-3 rounded-xl border border-sidebar-border/70 bg-sidebar-accent/45 px-2.5 py-3">
          <BrandMark className="size-9 drop-shadow-sm" />
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-[13px] font-extrabold tracking-tight text-sidebar-accent-foreground">Product Failure</p>
            <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/55">Detective platform</p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent className="px-2 pt-3">
        <SidebarGroup>
          <SidebarGroupLabel className="px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-sidebar-foreground/45">Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1.5">
              {items.map((item) => (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname.startsWith(item.to)}
                    tooltip={item.title}
                    className="h-10 rounded-xl px-3 text-[13px] font-medium transition-all duration-200 hover:translate-x-0.5 hover:bg-sidebar-accent data-[active=true]:bg-sidebar-primary data-[active=true]:font-semibold data-[active=true]:text-sidebar-primary-foreground data-[active=true]:shadow-md"
                  >
                    <Link to={item.to} onClick={() => setOpenMobile(false)}>
                      <item.icon className="size-[17px]" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <div className="mx-3 mt-5 rounded-xl border border-sidebar-border/70 bg-sidebar-accent/35 p-3 group-data-[collapsible=icon]:hidden">
          <div className="flex items-center gap-2 text-sidebar-accent-foreground">
            <Activity className="size-3.5 text-sidebar-primary" />
            <span className="text-[11px] font-semibold">Quality workspace</span>
          </div>
          <p className="mt-1.5 text-[10px] leading-4 text-sidebar-foreground/55">Track complaints, investigate patterns and retain product context.</p>
        </div>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border/70 px-2 py-3">
        <div className="mb-2 flex min-w-0 items-center gap-2 px-2 group-data-[collapsible=icon]:hidden">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-accent text-xs font-bold text-sidebar-accent-foreground">
            {userName.trim().slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-sidebar-accent-foreground">{userName}</p>
            <p className="text-[10px] text-sidebar-foreground/50">Workspace member</p>
          </div>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onSignOut} tooltip="Sign out" className="h-9 rounded-xl px-3 text-xs text-sidebar-foreground/70 transition-colors hover:bg-destructive/15 hover:text-sidebar-accent-foreground">
              <LogOut className="size-4" />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
