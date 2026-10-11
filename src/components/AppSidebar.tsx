import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  BookOpen,
  BookOpenCheck,
  BrainCircuit,
  Calculator,
  CalendarClock,
  CandlestickChart,
  CircleDot,
  Radar,
  FlaskConical,
  ClipboardCheck,
  PieChart,
  Target,
  LineChart,
  NotebookPen,
  Settings,
} from "lucide-react";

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
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

const navigation = [
  { label: "Overview", to: "/" as const, icon: BarChart3 },
  { label: "Live markets", to: "/live" as const, icon: LineChart },
  { label: "AI analyst", to: "/analyst" as const, icon: BrainCircuit },
  { label: "Trading desk", to: "/desk" as const, icon: Radar },
  { label: "Journal", to: "/journal" as const, icon: NotebookPen },
  { label: "Analytics", to: "/analytics" as const, icon: PieChart },
  { label: "Signal scorecard", to: "/scorecard" as const, icon: Target },
  { label: "Pre-trade check", to: "/checklist" as const, icon: ClipboardCheck },
  { label: "Playbook", to: "/playbook" as const, icon: BookOpenCheck },
  { label: "Quant guide", to: "/quant-guide" as const, icon: FlaskConical },
  { label: "Risk planner", to: "/risk" as const, icon: Calculator },
  { label: "News mode", to: "/news" as const, icon: CalendarClock },
  { label: "Research", to: "/research" as const, icon: BookOpen },
  { label: "Settings", to: "/settings" as const, icon: Settings },
];

export function AppSidebar() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  return (
    <Sidebar collapsible="icon" className="border-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border p-3">
        <Link to="/" className="flex h-10 items-center gap-3 overflow-hidden px-1">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
            <CandlestickChart className="size-4" />
          </span>
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate font-mono text-xs font-semibold uppercase text-sidebar-foreground">
                ICT Companion
              </span>
              <span className="block truncate font-mono text-[9px] uppercase text-muted-foreground">
                Market context
              </span>
            </span>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent className="pt-2">
        <SidebarGroup>
          <SidebarGroupLabel className="font-mono text-[9px] uppercase text-muted-foreground">
            Workspace
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigation.map((item) => {
                const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.label}
                      className="h-9 font-mono text-[11px] uppercase data-[active=true]:border data-[active=true]:border-primary/30 data-[active=true]:bg-primary/10 data-[active=true]:text-primary"
                    >
                      <Link to={item.to}>
                        <item.icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="font-mono text-[9px] uppercase text-muted-foreground">
            Markets
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {["NAS100", "XAUUSD"].map((symbol) => {
                const active = pathname === `/symbol/${symbol}`;
                return (
                  <SidebarMenuItem key={symbol}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={symbol}
                      className="h-9 font-mono text-[11px] data-[active=true]:bg-sidebar-accent"
                    >
                      <Link to="/symbol/$symbol" params={{ symbol }}>
                        <CircleDot className={symbol === "NAS100" ? "text-bullish" : "text-warning"} />
                        <span>{symbol}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3">
        <div className="flex h-8 items-center gap-3 overflow-hidden px-1">
          <span className="relative flex size-8 shrink-0 items-center justify-center">
            <span className="absolute size-2 rounded-full bg-bullish motion-safe:animate-pulse" />
          </span>
          {!collapsed && (
            <span className="font-mono text-[9px] uppercase text-muted-foreground">
              Context engine ready
            </span>
          )}
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}