"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  GitPullRequest,
  ExternalLink,
  FileCode,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Shield,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PullRequestData {
  id: string;
  prNumber: number;
  title: string;
  repository: string;
  branch: string;
  sourceBranch: string;
  status: "open" | "merged" | "closed";
  checksPassed: boolean;
  checksTotal: number;
  filesChanged: number;
  testsPassed: number;
  testsFailed: number;
  testsTotal: number;
  url: string;
  riskLevel: "low" | "medium" | "high";
  taskId: string;
  createdAt: string;
}

interface PrReviewCardProps {
  pr: PullRequestData;
  onRequestCorrections?: (prId: string) => void;
}

const riskConfig = {
  low: { color: "text-green-500", bg: "bg-green-50 dark:bg-green-950", label: "Bajo" },
  medium: { color: "text-yellow-500", bg: "bg-yellow-50 dark:bg-yellow-950", label: "Medio" },
  high: { color: "text-red-500", bg: "bg-red-50 dark:bg-red-950", label: "Alto" },
};

export function PrReviewCard({ pr, onRequestCorrections }: PrReviewCardProps) {
  const risk = riskConfig[pr.riskLevel] ?? riskConfig.medium;

  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-full",
                pr.status === "open" && "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400",
                pr.status === "merged" && "bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-400",
                pr.status === "closed" && "bg-muted text-muted-foreground"
              )}
              aria-hidden="true"
            >
              <GitPullRequest className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">
                PR #{pr.prNumber}: {pr.title}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {pr.repository} · {pr.branch}
              </p>
            </div>
          </div>

          <Badge
            variant={
              pr.status === "open"
                ? "default"
                : pr.status === "merged"
                  ? "secondary"
                  : "outline"
            }
          >
            {pr.status === "open" ? "Abierto" : pr.status === "merged" ? "Mergeado" : "Cerrado"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex items-center gap-2">
            <FileCode className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Archivos</p>
              <p className="text-sm font-medium">{pr.filesChanged}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {pr.checksPassed ? (
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            ) : (
              <XCircle className="h-4 w-4 text-red-500" />
            )}
            <div>
              <p className="text-xs text-muted-foreground">Checks</p>
              <p className="text-sm font-medium">
                {pr.checksPassed ? "Pasando" : "Fallando"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500" />
            <div>
              <p className="text-xs text-muted-foreground">Tests</p>
              <p className="text-sm font-medium">
                {pr.testsPassed}/{pr.testsTotal} pasando
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Shield className={cn("h-4 w-4", risk.color)} />
            <div>
              <p className="text-xs text-muted-foreground">Riesgo</p>
              <p className={cn("text-sm font-medium", risk.color)}>{risk.label}</p>
            </div>
          </div>
        </div>

        <Separator />

        <div className="flex items-center gap-2">
          {pr.testsFailed > 0 && (
            <div className="flex items-center gap-1 text-sm text-red-500">
              <AlertCircle className="h-4 w-4" />
              <span>{pr.testsFailed} tests fallando</span>
            </div>
          )}
          {pr.riskLevel === "high" && (
            <div className="flex items-center gap-1 text-sm text-red-500">
              <AlertTriangle className="h-4 w-4" />
              <span>Cambios de alto riesgo detectados</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pt-2">
          <Button variant="outline" size="sm" asChild>
            <a href={pr.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" />
              Abrir en GitHub
            </a>
          </Button>
          {pr.status === "open" && onRequestCorrections && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onRequestCorrections(pr.id)}
            >
              Solicitar correcciones
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
