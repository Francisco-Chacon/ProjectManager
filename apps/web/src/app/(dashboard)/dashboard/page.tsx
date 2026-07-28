"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, FileText, CheckSquare, GitBranch, DollarSign, Cpu, ArrowRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/hooks/use-auth";

interface DashboardStats {
  conversations: number;
  requirements: number;
  tasks: number;
  pullRequests: number;
  organizations?: number;
  users?: number;
  providers?: number;
  budgets?: { total: number; used: number };
}

function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => apiClient<DashboardStats>("/dashboard"),
    refetchInterval: 30000,
  });
}

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { data: stats, isLoading } = useDashboard();

  useEffect(() => {
    if (user?.mustChangePassword) {
      router.push("/auth/change-password");
    }
  }, [user, router]);

  const summaryCards = [
    { title: "Conversaciones", value: stats?.conversations ?? 0, icon: MessageSquare, href: "/chat", color: "text-blue-500" },
    { title: "Requerimientos", value: stats?.requirements ?? 0, icon: FileText, href: "/requirements", color: "text-orange-500" },
    { title: "Tareas", value: stats?.tasks ?? 0, icon: CheckSquare, href: "/tasks", color: "text-green-500" },
    { title: "Pull Requests", value: stats?.pullRequests ?? 0, icon: GitBranch, href: "/pull-requests", color: "text-purple-500" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Resumen de la actividad de tu organización</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-4 rounded-full" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-8 w-12 mb-2" />
                  <Skeleton className="h-3 w-20" />
                </CardContent>
              </Card>
            ))
          : summaryCards.map((card) => (
              <Link key={card.title} href={card.href}>
                <Card className="hover:bg-muted/50 transition-colors cursor-pointer h-full">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      {card.title}
                    </CardTitle>
                    <card.icon className={`h-4 w-4 ${card.color}`} />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{card.value}</div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                      Ver detalle <ArrowRight className="h-3 w-3" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
      </div>

      {stats?.budgets && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <DollarSign className="h-5 w-5 text-yellow-500" />
              Presupuesto
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <div className="text-sm text-muted-foreground mb-1">Consumo mensual</div>
                <div className="h-3 bg-secondary rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{ width: `${Math.min(100, (stats.budgets.used / stats.budgets.total) * 100)}%` }}
                  />
                </div>
              </div>
              <Badge variant="outline" className="text-lg font-mono">
                ${stats.budgets.used} / ${stats.budgets.total}
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
