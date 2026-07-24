"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MessageSquare, FileText, CheckSquare, Activity } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/hooks/use-auth";

function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => apiClient<{ conversations: number; requirements: number; tasks: number; pullRequests: number }>("/dashboard"),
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
    {
      title: "Conversaciones",
      value: stats?.conversations ?? 0,
      description: "Total",
      icon: MessageSquare,
    },
    {
      title: "Requerimientos",
      value: stats?.requirements ?? 0,
      description: "Total",
      icon: FileText,
    },
    {
      title: "Tareas",
      value: stats?.tasks ?? 0,
      description: "Total",
      icon: CheckSquare,
    },
    {
      title: "Pull Requests",
      value: stats?.pullRequests ?? 0,
      description: "Total",
      icon: Activity,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Resumen de la actividad de tu organización
        </p>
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
              <Card key={card.title}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {card.title}
                  </CardTitle>
                  <card.icon className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{card.value}</div>
                  <p className="text-xs text-muted-foreground">{card.description}</p>
                </CardContent>
              </Card>
            ))}
      </div>
    </div>
  );
}
