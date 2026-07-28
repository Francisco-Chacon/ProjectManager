"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  LayoutDashboard,
  MessageSquare,
  FileText,
  CheckSquare,
  Shield,
  Zap,
  ScrollText,
  PanelLeftClose,
  PanelLeft,
  Bot,
  GitBranch,
  FolderGit2,
  Users,
  Building2,
  FolderKanban,
  DollarSign,
  Code2,
  ChevronDown,
  Settings,
  User2,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

interface NavItem {
  title: string;
  href: string;
  icon: React.ElementType;
  permission?: string;
  rootOnly?: boolean;
}

const mainNavItems: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Conversaciones", href: "/chat", icon: MessageSquare },
  { title: "Requerimientos", href: "/requirements", icon: FileText },
  { title: "Tareas", href: "/tasks", icon: CheckSquare },
  { title: "Repositorios", href: "/repositories", icon: FolderGit2 },
  { title: "Pull Requests", href: "/pull-requests", icon: GitBranch },
  { title: "Mi Perfil", href: "/profile", icon: User2 },
];

const adminNavItems: NavItem[] = [
  { title: "Usuarios", href: "/admin/users", icon: Users, permission: "admin_users:ver" },
  { title: "Organizaciones", href: "/admin/organizations", icon: Building2, permission: "admin_organizations:ver" },
  { title: "Proyectos", href: "/admin/projects", icon: FolderKanban, permission: "admin_projects:ver" },
  { title: "Repositorios", href: "/admin/repositories", icon: FolderGit2, permission: "admin_repositories:ver" },
  { title: "Proveedores", href: "/admin/providers", icon: Zap, permission: "admin_providers:ver" },
  { title: "Presupuestos", href: "/admin/budgets", icon: DollarSign, permission: "admin_budgets:ver" },
  { title: "Skills", href: "/admin/skills", icon: Bot, permission: "admin_skills:ver" },
  { title: "Roles", href: "/admin/roles", icon: Shield, permission: "admin_roles:ver" },
  { title: "Auditoría", href: "/admin/audit", icon: ScrollText, permission: "admin_audit:ver" },
  { title: "Componentes", href: "/admin/components", icon: Code2, permission: "admin_components:ver" },
  { title: "Ajustes", href: "/admin/settings", icon: Settings, rootOnly: true },
  { title: "API Docs", href: `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/v1/docs`, icon: Code2, permission: "admin_components:ver", external: true },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const { can, user } = useAuth();
  const isAdminActive = pathname.startsWith("/admin");
  const [adminExpanded, setAdminExpanded] = useState(isAdminActive);

  useEffect(() => {
    if (isAdminActive) setAdminExpanded(true);
  }, [isAdminActive]);

  const isAdmin = can("admin_users:ver") || can("admin_roles:ver") || user?.roles?.some((r) => r === "Administrador" || r === "Root") || false;
  const isRoot = can("root:access") || user?.roles?.includes("Root") || false;

  const visibleAdminItems = adminNavItems.filter(
    (item) => {
      if (item.rootOnly && !isRoot) return false;
      if (item.permission && !can(item.permission)) return false;
      return true;
    },
  );

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r bg-background transition-all duration-300",
        collapsed ? "w-16" : "w-60",
      )}
    >
      <div className="flex h-14 items-center border-b px-4">
        {!collapsed && (
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-lg">
            <Bot className="h-6 w-6 text-primary" />
            <span>InverAI</span>
          </Link>
        )}
        {collapsed && (
          <Link href="/dashboard" className="mx-auto">
            <Bot className="h-6 w-6 text-primary" />
          </Link>
        )}
        <Button
          variant="ghost"
          size="icon"
          className={cn("ml-auto h-8 w-8", collapsed && "mx-auto ml-0")}
          onClick={onToggle}
          aria-label={collapsed ? "Expandir sidebar" : "Colapsar sidebar"}
        >
          {collapsed ? <PanelLeft className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </Button>
      </div>

      <nav className="flex-1 overflow-y-auto p-2">
        <div className="space-y-1">
          {mainNavItems.map((item) => (
            <SidebarItem
              key={item.href}
              item={item}
              collapsed={collapsed}
              isActive={pathname === item.href || pathname.startsWith(item.href + "/")}
            />
          ))}
        </div>

        {isAdmin && (
          <>
            <Separator className="my-3" />

            {collapsed ? (
              <div className="space-y-1">
                {visibleAdminItems.map((item) => (
                  <SidebarItem
                    key={item.href}
                    item={item}
                    collapsed={collapsed}
                    isActive={pathname === item.href || pathname.startsWith(item.href + "/")}
                  />
                ))}
              </div>
            ) : (
              <div className="space-y-1">
                <button
                  onClick={() => setAdminExpanded(!adminExpanded)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground",
                    isAdminActive ? "text-accent-foreground" : "text-muted-foreground",
                  )}
                  aria-expanded={adminExpanded}
                  aria-label="Administración"
                >
                  <Shield className="h-5 w-5 shrink-0" />
                  <span className="flex-1 text-left">Administración</span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 transition-transform",
                      adminExpanded && "rotate-180",
                    )}
                  />
                </button>

                {adminExpanded && (
                  <div className="ml-4 space-y-1 border-l pl-2">
                    {visibleAdminItems.map((item) => (
                      <SidebarItem
                        key={item.href}
                        item={item}
                        collapsed={false}
                        isActive={pathname === item.href || pathname.startsWith(item.href + "/")}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </nav>
    </aside>
  );
}

function SidebarItem({
  item,
  collapsed,
  isActive,
}: {
  item: NavItem;
  collapsed: boolean;
  isActive: boolean;
}) {
  const link = (
    <Link
      href={item.href}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground",
        isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground",
        collapsed && "justify-center px-2",
      )}
    >
      <item.icon className="h-5 w-5 shrink-0" />
      {!collapsed && <span>{item.title}</span>}
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip key={item.href}>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right">{item.title}</TooltipContent>
      </Tooltip>
    );
  }

  return link;
}
