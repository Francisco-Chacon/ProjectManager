'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { ModelSelector } from '@/components/shared/model-selector';
import { BranchCombobox } from '@/components/shared/branch-combobox';
import { SearchInput } from '@/components/shared/search-input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ChevronLeft, ChevronRight, Check, AlertTriangle } from 'lucide-react';
import { useRequirements } from '@/hooks/use-requirements';
import { useRepositories } from '@/hooks/use-repositories';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const STEPS = [
  { key: 'requirement', label: 'Requerimiento' },
  { key: 'repository', label: 'Repositorio' },
  { key: 'branches', label: 'Ramas' },
  { key: 'model', label: 'Modelo IA' },
  { key: 'review', label: 'Revisar' },
  { key: 'confirm', label: 'Confirmar' },
];

interface CreateTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: {
    requirementId: string;
    projectId: string;
    repositoryId: string;
    type: 'maintenance' | 'scaffolding' | 'audit';
    sourceBranch: string;
    targetBranch: string;
    config?: {
      description?: string;
      model?: string;
      provider?: string;
      skillIds?: string[];
      generatePlan?: boolean;
    };
  }) => void;
  isSubmitting: boolean;
}

export function CreateTaskDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
}: CreateTaskDialogProps) {
  const [step, setStep] = useState(0);
  const [selectedReqId, setSelectedReqId] = useState<string>('');
  const [selectedRepoId, setSelectedRepoId] = useState<string>('');
  const [taskType, setTaskType] = useState<'maintenance' | 'scaffolding' | 'audit'>('maintenance');
  const [plan, setPlan] = useState('');
  const [sourceBranch, setSourceBranch] = useState('');
  const [targetBranch, setTargetBranch] = useState('');
  const [selectedModel, setSelectedModel] = useState('');
  const [selectedProvider, setSelectedProvider] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [reqSearch, setReqSearch] = useState('');
  const [generatePlan, setGeneratePlan] = useState(true);

  const { data: requirements, isLoading: reqsLoading } = useRequirements();
  const { data: repositories, isLoading: reposLoading } = useRepositories();

  const { data: approvedSkills } = useQuery<
    Array<{ id: string; name: string; description?: string; status: string }>
  >({
    queryKey: ['admin', 'skills', 'approved'],
    queryFn: () => api.get('/skills?status=approved'),
  });

  const approvedReqs = requirements?.filter((r) => r.status === 'approved');
  const filteredReqs = (approvedReqs ?? []).filter(
    (r) =>
      !reqSearch ||
      r.title.toLowerCase().includes(reqSearch.toLowerCase()) ||
      r.id.toLowerCase().includes(reqSearch.toLowerCase()) ||
      (r.description ?? '').toLowerCase().includes(reqSearch.toLowerCase()),
  );
  const activeRepos = repositories?.filter((r) => r.status === 'active');

  const selectedReq = requirements?.find((r) => r.id === selectedReqId);
  const selectedRepo = repositories?.find((r) => r.id === selectedRepoId);

  const { data: branches, isLoading: branchesLoading } = useQuery({
    queryKey: ['github', 'branches', selectedRepo?.fullPath],
    queryFn: () => {
      const params = new URLSearchParams({ repo: selectedRepo!.fullPath });
      if (selectedRepo?.platform) params.set('platform', selectedRepo.platform);
      return api.get(`/github/branches?${params.toString()}`) as Promise<Array<{ name: string }>>;
    },
    enabled: !!selectedRepo?.fullPath,
  });

  useEffect(() => {
    if (branches && branches.length > 0 && !sourceBranch) {
      const first = branches[0];
      if (first) setSourceBranch(first.name);
    }
  }, [branches, sourceBranch]);

  const reset = () => {
    setStep(0);
    setSelectedReqId('');
    setSelectedRepoId('');
    setTaskType('maintenance');
    setPlan('');
    setSourceBranch('');
    setTargetBranch('');
    setSelectedProvider('');
    setSelectedModel('');
    setSelectedSkills([]);
  };

  const handleClose = (open: boolean) => {
    if (!open) reset();
    onOpenChange(open);
  };

  const canProceed = () => {
    switch (step) {
      case 0:
        return !!selectedReqId;
      case 1:
        return !!selectedRepoId;
      case 2:
        return !!sourceBranch && !!targetBranch;
      case 3:
        return !!selectedModel;
      case 4:
        return true;
      default:
        return true;
    }
  };

  const handleSubmit = () => {
    // Si no hay proveedor seleccionado (ej. un solo proveedor configurado),
    // derivarlo del prefijo del modelo elegido.
    const providerToSend = selectedProvider || (selectedModel?.split('/')[0]?.toLowerCase() ?? '');
    onSubmit({
      requirementId: selectedReqId,
      projectId: selectedRepo?.projectId || '',
      repositoryId: selectedRepoId,
      type: taskType,
      sourceBranch,
      targetBranch,
      config: {
        description: plan || selectedReq?.title,
        model: selectedModel,
        provider: providerToSend,
        skillIds: selectedSkills,
        generatePlan: taskType !== 'audit' ? generatePlan : false,
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader className="shrink-0">
          <DialogTitle>Nueva tarea</DialogTitle>
          <DialogDescription>
            Configura los parámetros para ejecutar una nueva tarea de desarrollo
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 py-2 shrink-0">
          {STEPS.map((s, i) => (
            <div key={s.key} className="flex items-center gap-1">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium ${
                  i < step
                    ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                    : i === step
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                }`}
              >
                {i < step ? <Check className="h-4 w-4" /> : i + 1}
              </div>
              <span className="hidden sm:inline text-xs text-muted-foreground">{s.label}</span>
            </div>
          ))}
        </div>

        <div className="min-h-[200px] flex-1 overflow-y-auto pr-1">
          {step === 0 && (
            <div className="space-y-4">
              <Label>Selecciona un requerimiento aprobado</Label>
              <SearchInput
                placeholder="Buscar requerimientos..."
                value={reqSearch}
                onChange={setReqSearch}
              />
              {reqsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : !approvedReqs || approvedReqs.length === 0 ? (
                <div className="rounded-lg border-2 border-dashed p-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    No hay requerimientos aprobados disponibles.
                  </p>
                </div>
              ) : filteredReqs.length === 0 ? (
                <div className="rounded-lg border-2 border-dashed p-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    No se encontraron requerimientos con ese criterio.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {filteredReqs.map((req) => (
                    <button
                      key={req.id}
                      className={`w-full rounded-lg border p-3 text-left transition-colors hover:bg-accent ${
                        selectedReqId === req.id ? 'border-primary bg-primary/5' : ''
                      }`}
                      onClick={() => setSelectedReqId(req.id)}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs text-muted-foreground">{req.id}</span>
                        <Badge variant="outline" className="text-xs">
                          {req.priority === 'critical'
                            ? 'Crítica'
                            : req.priority === 'high'
                              ? 'Alta'
                              : req.priority === 'medium'
                                ? 'Media'
                                : 'Baja'}
                        </Badge>
                      </div>
                      <p className="text-sm font-medium">{req.title}</p>
                      <div className="text-xs text-muted-foreground line-clamp-2 [&_p]:my-0">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {req.description || ''}
                        </ReactMarkdown>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <Label>Selecciona un repositorio autorizado</Label>
              {reposLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : !activeRepos || activeRepos.length === 0 ? (
                <div className="rounded-lg border-2 border-dashed p-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    No hay repositorios activos disponibles.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {activeRepos.map((repo) => (
                    <button
                      key={repo.id}
                      className={`w-full rounded-lg border p-3 text-left transition-colors hover:bg-accent ${
                        selectedRepoId === repo.id ? 'border-primary bg-primary/5' : ''
                      }`}
                      onClick={() => setSelectedRepoId(repo.id)}
                    >
                      <p className="font-mono text-sm">{repo.fullPath}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{repo.projectName}</span>
                        <span>·</span>
                        <span>{repo.defaultBranch}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <Label>Configurar ramas</Label>
              {branchesLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">Rama base (source)</Label>
                    <BranchCombobox
                      branches={branches?.map((b) => b.name) ?? []}
                      value={sourceBranch}
                      onChange={(v) => {
                        setSourceBranch(v);
                        if (!targetBranch) {
                          const slug =
                            selectedReq?.title
                              ?.slice(0, 30)
                              .replace(/[^a-z0-9]/gi, '-')
                              .toLowerCase() || 'task';
                          setTargetBranch(`feat/${slug}`);
                        }
                      }}
                      isLoading={branchesLoading}
                      placeholder="Seleccionar rama base..."
                    />
                    <p className="text-xs text-muted-foreground">
                      De donde saldrá el código base para la tarea.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">
                      Nueva rama de trabajo (target)
                    </Label>
                    <Input
                      placeholder="feat/nombre-de-la-tarea"
                      value={targetBranch}
                      onChange={(e) => setTargetBranch(e.target.value)}
                      className="text-xs font-mono"
                    />
                    {targetBranch &&
                      branches &&
                      (branches.some((b) => b.name === targetBranch) ? (
                        <Badge variant="destructive" className="text-xs">
                          Ya existe
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-xs">
                          Nueva rama
                        </Badge>
                      ))}
                    <p className="text-xs text-muted-foreground">
                      El agente creará esta rama y hará el PR contra{' '}
                      {sourceBranch || 'la rama base'}.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <ModelSelector
                value={selectedModel}
                onChange={setSelectedModel}
                provider={selectedProvider}
                onProviderChange={(p) => {
                  setSelectedProvider(p);
                  setSelectedModel('');
                }}
                label="Modelo de IA"
                className="w-full"
              />
              <div className="flex gap-3 pt-4">
                <button
                  className={`flex-1 rounded-lg border p-3 text-left transition-colors hover:bg-accent ${
                    taskType === 'maintenance' ? 'border-primary bg-primary/5' : ''
                  }`}
                  onClick={() => setTaskType('maintenance')}
                >
                  <p className="font-medium text-sm">Modificación</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Modifica un proyecto existente
                  </p>
                </button>
                <button
                  className={`flex-1 rounded-lg border p-3 text-left transition-colors hover:bg-accent ${
                    taskType === 'scaffolding' ? 'border-primary bg-primary/5' : ''
                  }`}
                  onClick={() => setTaskType('scaffolding')}
                >
                  <p className="font-medium text-sm">Proyecto nuevo</p>
                  <p className="text-xs text-muted-foreground mt-1">Genera desde cero</p>
                </button>
                <button
                  className={`flex-1 rounded-lg border p-3 text-left transition-colors hover:bg-accent ${
                    taskType === 'audit' ? 'border-primary bg-primary/5' : ''
                  }`}
                  onClick={() => setTaskType('audit')}
                >
                  <p className="font-medium text-sm">Revisar código</p>
                  <p className="text-xs text-muted-foreground mt-1">Audita y devuelve un reporte</p>
                </button>
              </div>

              {taskType !== 'audit' && (
                <div className="rounded-lg border p-3 space-y-2">
                  <label className="flex items-start justify-between gap-3 cursor-pointer">
                    <div>
                      <p className="text-sm font-medium">Generar plan de implementación</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        El agente primero analiza el código y arma un plan antes de implementar.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={generatePlan}
                      onChange={(e) => setGeneratePlan(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-primary"
                    />
                  </label>
                  <div className="text-xs text-muted-foreground space-y-1 border-t pt-2">
                    <p>
                      ✓ <strong>Ventaja</strong>: mejor calidad en tareas complejas, el agente parte
                      de una hoja de ruta.
                    </p>
                    <p>
                      ✗ <strong>Desventaja</strong>: usa más tokens y la tarea tarda más (una
                      llamada extra al modelo).
                    </p>
                    <p className="text-muted-foreground/70">
                      Para cambios chicos o rápidos, podés desactivarlo.
                    </p>
                  </div>
                </div>
              )}

              {(approvedSkills?.length ?? 0) > 0 && (
                <div className="space-y-2">
                  <Label>Skills (opcional)</Label>
                  <div className="flex flex-wrap gap-2">
                    {approvedSkills?.map((s) => {
                      const active = selectedSkills.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() =>
                            setSelectedSkills((prev) =>
                              active ? prev.filter((id) => id !== s.id) : [...prev, s.id],
                            )
                          }
                          className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                            active
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'border-border text-muted-foreground hover:bg-accent'
                          }`}
                        >
                          {s.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <Label>Revisión del plan</Label>

              {selectedReq && (
                <div className="rounded-lg border p-4 space-y-3">
                  <div>
                    <span className="text-xs text-muted-foreground">Requerimiento</span>
                    <p className="text-sm font-medium">{selectedReq.title ?? 'Sin título'}</p>
                    <p className="text-xs text-muted-foreground">
                      {selectedReq.description?.slice(0, 200) ?? ''}
                      {(selectedReq.description?.length ?? 0) > 200 ? '...' : ''}
                    </p>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground">Repositorio</span>
                    <p className="text-sm font-mono">{selectedRepo?.fullPath}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div>
                      <span className="text-xs text-muted-foreground">Tipo</span>
                      <Badge variant="outline" className="ml-1">
                        {taskType === 'maintenance'
                          ? 'Modificación'
                          : taskType === 'scaffolding'
                            ? 'Proyecto nuevo'
                            : 'Revisar código'}
                      </Badge>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Modelo</span>
                      <Badge variant="outline" className="ml-1">
                        {selectedModel}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="plan" className="text-xs">
                      Notas del plan (opcional)
                    </Label>
                    <Textarea
                      id="plan"
                      className="mt-1"
                      rows={3}
                      value={plan}
                      onChange={(e) => setPlan(e.target.value)}
                      placeholder="Instrucciones adicionales para el agente..."
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-yellow-500" />
                <span className="text-sm font-medium">Confirmar ejecución</span>
              </div>

              <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-800 dark:bg-yellow-950">
                <p className="text-sm">
                  Se creará una tarea para <strong>{selectedReq?.title}</strong> en{' '}
                  <span className="font-mono">{selectedRepo?.fullPath}</span> desde{' '}
                  <strong>{sourceBranch}</strong> → <strong>{targetBranch}</strong>.
                </p>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  <li>· El agente creará una rama de trabajo</li>
                  <li>· Se ejecutarán pruebas automáticas</li>
                  <li>· Se generará un Pull Request para revisión</li>
                  <li>· Se registrarán costos y métricas</li>
                </ul>
              </div>

              <p className="text-xs text-muted-foreground">
                Costo estimado:{' '}
                <span className="font-medium">
                  {taskType === 'maintenance'
                    ? '$0.05 - $0.50'
                    : taskType === 'scaffolding'
                      ? '$0.10 - $2.00'
                      : '$0.05 - $0.50'}
                </span>{' '}
                (dependiendo del modelo y complejidad)
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 border-t pt-3">
          <div className="flex items-center justify-between w-full">
            <Button
              variant="ghost"
              onClick={() => setStep(Math.max(0, step - 1))}
              disabled={step === 0}
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              Anterior
            </Button>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => handleClose(false)}>
                Cancelar
              </Button>
              {step < 5 ? (
                <Button onClick={() => setStep(step + 1)} disabled={!canProceed()}>
                  Siguiente
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              ) : (
                <Button onClick={handleSubmit} disabled={isSubmitting}>
                  {isSubmitting ? 'Creando tarea...' : 'Ejecutar tarea'}
                </Button>
              )}
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
