'use client';

import { useEffect, useState } from 'react';
import {
  useConsumptionPreview,
  useStartProductionOrder,
} from '@/hooks/use-production';
import { formatQuantity } from '@/lib/number';
import { extractApiError, isConflictError } from '@/lib/api-error';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { ProductionOrderDetail } from '@/types/production';

interface StartDialogProps {
  order: ProductionOrderDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConflict?: () => void;
}

export default function StartDialog({
  order,
  open,
  onOpenChange,
  onConflict,
}: StartDialogProps) {
  const start = useStartProductionOrder();
  const preview = useConsumptionPreview(order.id, open);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const items = preview.data?.items ?? [];
  const insufficient = items.filter((item) => !item.sufficient);
  const blocked =
    preview.isLoading ||
    preview.isError ||
    preview.data?.hasInsufficientStock === true;

  const handleStart = async () => {
    if (blocked) return;
    setError(null);
    try {
      await start.mutateAsync(order.id);
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
      if (isConflictError(err)) {
        onConflict?.();
        preview.refetch?.();
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Iniciar lote</DialogTitle>
          <DialogDescription>
            O lote {order.code} passará para em andamento.
          </DialogDescription>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          Ao iniciar, os insumos previstos serão baixados do estoque conforme a
          ficha.
        </p>

        {preview.isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando prévia...</p>
        ) : preview.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {extractApiError(preview.error)}
          </p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum insumo previsto para este lote.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Insumo</TableHead>
                  <TableHead>Previsto</TableHead>
                  <TableHead>Saldo atual</TableHead>
                  <TableHead>Saldo após</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.ingredientId}>
                    <TableCell className="font-medium">
                      {item.ingredientName}
                    </TableCell>
                    <TableCell>
                      {formatQuantity(item.plannedQuantity, item.unit)}
                    </TableCell>
                    <TableCell>
                      {formatQuantity(item.currentStock, item.unit)}
                    </TableCell>
                    <TableCell
                      className={
                        item.projectedStock !== null && item.projectedStock < 0
                          ? 'font-medium text-destructive'
                          : undefined
                      }
                    >
                      {formatQuantity(item.projectedStock, item.unit)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {insufficient.length > 0 ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            Estoque insuficiente para iniciar:{' '}
            {insufficient.map((item) => item.ingredientName).join(', ')}
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            className="h-11"
            disabled={start.isPending || blocked}
            onClick={handleStart}
          >
            Iniciar lote
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
