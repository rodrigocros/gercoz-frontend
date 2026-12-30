'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useReopenPeriod } from '@/hooks/use-cmv';
import { extractApiError } from '@/lib/api-error';
import {
  CMV_PERIOD_TYPE_LABELS,
  type CmvPeriod,
} from '@/types/cmv';
import { formatDateBR } from '../format';

interface ReopenPeriodDialogProps {
  open: boolean;
  period: CmvPeriod | null;
  onOpenChange: (open: boolean) => void;
}

export default function ReopenPeriodDialog({
  open,
  period,
  onOpenChange,
}: ReopenPeriodDialogProps) {
  const { mutateAsync: reopenAsync, isPending } = useReopenPeriod();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open, period?.id]);

  const handleConfirm = async () => {
    if (!period) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Informe o motivo da reabertura');
      return;
    }
    setError('');
    try {
      await reopenAsync({ id: period.id, reason: trimmed });
      onOpenChange(false);
    } catch (caught) {
      setError(extractApiError(caught));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Reabrir período</DialogTitle>
          <DialogDescription>
            {period
              ? `${CMV_PERIOD_TYPE_LABELS[period.type]} ${period.periodKey} (${formatDateBR(period.startDate)} a ${formatDateBR(period.endDate)})`
              : 'Reabra um período fechado informando o motivo.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 text-sm">
          <p className="text-muted-foreground">
            A reabertura mantém os snapshots anteriores e registra auditoria
            com o motivo informado. O próximo fechamento gera uma nova versão.
          </p>
          <label className="block text-sm font-medium" htmlFor="cmv-reopen-reason">
            Motivo da reabertura
          </label>
          <textarea
            id="cmv-reopen-reason"
            aria-label="Motivo da reabertura"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            className="w-full rounded-md border border-input bg-background p-2 text-sm"
            placeholder="Descreva o motivo da reabertura"
          />
        </div>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="button" disabled={isPending} onClick={handleConfirm}>
            Confirmar reabertura
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
