'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/use-auth';
import { api } from '@/lib/api-client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { User, Shield, Mail, Calendar, Save } from 'lucide-react';

export default function ProfilePage() {
  const { user, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');

  const updateProfile = useMutation({
    mutationFn: (data: { name: string }) => api.patch('/users/me', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth'] });
      toast({ title: 'Perfil actualizado' });
      setEditing(false);
    },
    onError: (err: any) => {
      toast({
        title: 'Error',
        description: err?.message || 'No se pudo actualizar',
        variant: 'destructive',
      });
    },
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (!user) return null;

  const handleEdit = () => {
    setName(user.name || '');
    setEditing(true);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mi Perfil</h1>
        <p className="text-muted-foreground">Gestioná tu información personal</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-2xl font-bold text-primary">
              {user.name?.charAt(0)?.toUpperCase() || user.email?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div>
              <CardTitle>{user.name || 'Sin nombre'}</CardTitle>
              <CardDescription>{user.email}</CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      {editing ? (
        <Card>
          <CardHeader>
            <CardTitle>Editar perfil</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nombre</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre"
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => updateProfile.mutate({ name })}
                disabled={updateProfile.isPending}
              >
                <Save className="mr-2 h-4 w-4" />
                {updateProfile.isPending ? 'Guardando...' : 'Guardar'}
              </Button>
              <Button variant="outline" onClick={() => setEditing(false)}>
                Cancelar
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Información</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <User className="h-4 w-4 text-muted-foreground" />
              <div className="flex-1">
                <span className="text-xs text-muted-foreground">Nombre</span>
                <p className="text-sm">{user.name || 'No definido'}</p>
              </div>
            </div>
            <Separator />
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <div className="flex-1">
                <span className="text-xs text-muted-foreground">Email</span>
                <p className="text-sm">{user.email}</p>
              </div>
            </div>
            <Separator />
            <div className="flex items-center gap-3">
              <Shield className="h-4 w-4 text-muted-foreground" />
              <div className="flex-1">
                <span className="text-xs text-muted-foreground">Roles</span>
                <div className="flex gap-1 mt-1 flex-wrap">
                  {user.roles?.map((r) => (
                    <Badge key={r} variant="secondary" className="text-xs">
                      {r}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
            <Separator />
            <div className="flex items-center gap-3">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <div className="flex-1">
                <span className="text-xs text-muted-foreground">Miembro desde</span>
                <p className="text-sm">
                  {user.createdAt ? new Date(user.createdAt).toLocaleDateString('es-AR') : '—'}
                </p>
              </div>
            </div>
            <div className="pt-2">
              <Button variant="outline" size="sm" onClick={handleEdit}>
                Editar perfil
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
