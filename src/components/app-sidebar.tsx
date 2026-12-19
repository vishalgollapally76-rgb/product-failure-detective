import { Link, useRouterState } from "@tanstack/react-router";
import { BarChart3, BellRing, Brain, ClipboardList, FolderSearch, LayoutDashboard, LogOut, Plug, Radar, ScanSearch, Users } from "lucide-react";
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

const adminItems = [
  { title: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { title: "Complaints", to: "/complaints", icon: ClipboardList },
  { title: "Customers", to: "/customers", icon: Users },
  { title: "Customer updates", to: "/customer-updates", icon: BellRing },
  { title: "Defect detection", to: "/detection", icon: Radar },
  { title: "Investigations", to: "/investigations", icon: FolderSearch },
  { title: "AI visual inspection", to: "/visual-inspection", icon: ScanSearch },
  { title: "Analytics", to: "/analytics", icon: BarChart3 },
  { title: "Memory", to: "/memory", icon: Brain },
  { title: "Integrations", to: "/integrations", icon: Plug },
] as const;
const customerItems = [
  { title: "Customer home", to: "/customer", icon: LayoutDashboard },
] as const;

export function AppSidebar({ userName, isAdmin, onSignOut }: { userName: string; isAdmin: boolean; onSignOut: () => void }) {
  const { setOpenMobile } = useSidebar();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2.5 px-1 py-1.5">
          <BrandMark className="size-8" />
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-bold text-sidebar-accent-foreground">Product Failure</p>
            <p className="truncate text-xs text-sidebar-foreground/70">Detective</p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{isAdmin ? "Company workspace" : "Customer support"}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {(isAdmin ? adminItems : customerItems).map((item) => (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton asChild isActive={pathname.startsWith(item.to)} tooltip={item.title}>
                    <Link to={item.to} onClick={() => setOpenMobile(false)}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <p className="truncate px-2 text-xs text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">
          Signed in as {userName}
        </p>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onSignOut} tooltip="Sign out">
              <LogOut />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
