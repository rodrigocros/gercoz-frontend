'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useCancelCount, useInventoryCount } from '@/hooks/use-inventory';
import { extractApiError, isConflictError } from '@/lib/api-error';
import { formatDate, formatDateTime } from '@/lib/datetime';
import {
  inventoryCountStatusLabel,
  inventoryCountStatusVariant,
  inventoryCountTypeLabel,
  inventoryViewForRole,
  type BlindCount,
  type ManagerCount,
} from '@/types/inventory';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import CountBlindView from '../components/count-blind-view';
import CountManagerView from '../components/count-manager-view';

const ALLOWED_ROLES = ['ADMIN', 'CHEF', 'COOK'];
const CANCELABLE_STATUSES = ['OPEN', 'COUNTING', 'REVIEW'];

export default function InventarioDetalhePage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === 'string' ? params.id : '';
  const { user, isInitializing } = useAuth();
  const role = user?.role;

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const allowed = !!role && ALLOWED_ROLES.includes(role);
  const isManager = role === 'ADMIN' || role === 'CHEF';
  const view = inventoryViewForRole(role);

  const { data, isLoading, isError, error, refetch } = useInventoryCount(
    allowed ? id : '',
    view,
  );
  const cancelCount = useCancelCount();

  if (isInitializing) {
    return (
      <div className="p-6">
        <p role="status" className="text-sm text-muted-foreground">
          Carregando...
        </p>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="p-6">
        <p role="alert" className="text-sm text-destructive">
          Acesso restrito ao inventário.
        </p>
      </div>
    );
  }

  const backLink = (
    <Link
      href="/inventario"
      className="text-sm font-medium text-primary underline-offset-4 hover:underline"
    >
      ← Voltar para inventário
    </Link>
  );

  if (isLoading) {
    return (
      <div className="space-y-4 p-6">
        {backLink}
        <p className="text-sm text-muted-foreground">Carregando contagem...</p>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-4 p-6">
        {backLink}
        <p role="alert" className="text-sm text-destructive">
          {isError ? extractApiError(error) : 'Contagem não encontrada'}
        </p>
      </div>
    );
  }

  const canCancel =
    isManager && CANCELABLE_STATUSES.includes(data.status);

  const handleCancel = async () => {
    setCancelError(null);
    setCancelling(true);
    try {
      await cancelCount.mutateAsync(data.id);
      setCancelOpen(false);
    } catch (err) {
      setCancelError(extractApiError(err));
      if (isConflictError(err)) refetch();
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          {backLink}
          <h1 className="text-2xl font-bold">
            Contagem {inventoryCountTypeLabel(data.type).toLowerCase()}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={inventoryCountStatusVariant(data.status)}>
              {inventoryCountStatusLabel(data.status)}
            </Badge>
            <span className="text-xs text-muted-foreground">
              Data de negócio:{' '}
              {formatDate(data.businessDate ?? data.cutoffAt)}
            </span>
            {data.scheduledFor ? (
              <span className="text-xs text-muted-foreground">
                Agendada para {formatDate(data.scheduledFor)}
              </span>
            ) : null}
            <span className="text-xs text-muted-foreground">
              Corte: {formatDateTime(data.cutoffAt)}
            </span>
          </div>
          {data.notes ? (
            <p className="text-sm text-muted-foreground">{data.notes}</p>
          ) : null}
          {'createdBy' in data && data.createdBy ? (
            <p className="text-xs text-muted-foreground">
              Criada por {data.createdBy}
              {data.validatedBy
                ? ` · Validada por ${data.validatedBy}`
                : ''}
              {data.validatedAt ? ` em ${formatDateTime(data.validatedAt)}` : ''}
            </p>
          ) : null}
        </div>

        {canCancel ? (
          <Button
            variant="outline"
            className="h-11"
            onClick={() => {
              setCancelError(null);
              setCancelOpen(true);
            }}
          >
            Cancelar contagem
          </Button>
        ) : null}
      </div>

      {isManager ? (
        <CountManagerView
          count={data as ManagerCount}
          onRefresh={() => {
            void refetch();
          }}
        />
      ) : (
        <CountBlindView count={data as BlindCount} />
      )}

      <Dialog
        open={cancelOpen}
        onOpenChange={(open) => {
          if (!open && !cancelling) {
            setCancelOpen(false);
            setCancelError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar contagem</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            A contagem será cancelada e não poderá ser reaberta.
          </p>
          {cancelError ? (
            <p role="alert" className="text-sm text-destructive">
              {cancelError}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              className="h-11"
              onClick={() => {
                setCancelOpen(false);
                setCancelError(null);
              }}
              disabled={cancelling}
            >
              Voltar
            </Button>
            <Button
              variant="destructive"
              className="h-11"
              onClick={handleCancel}
              disabled={cancelling}
            >
              {cancelling ? 'Cancelando...' : 'Confirmar cancelamento'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
