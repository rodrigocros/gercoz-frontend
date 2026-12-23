'use client';

import { useState } from 'react';
import type { Ingredient } from '@/hooks/use-ingredients';
import {
  useAdjustStock,
  useRegisterStockLoss,
} from '@/hooks/use-ingredients';
import { parseDecimal } from '@/lib/number';
import { extractApiError } from '@/lib/api-error';
import { StockMovementTypeBadge } from './stock-movement-type-badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type StockManualMode = 'adjustment' | 'loss';

interface Props {
  ingredient: Ingredient | null;
  mode: StockManualMode;
  onClose: () => void;
}

export default function StockManualDialog({ ingredient, mode, onClose }: Props) {
  if (!ingredient) return null;
  return (
    <StockManualDialogInner
      key={`${mode}-${ingredient.id}`}
      ingredient={ingredient}
      mode={mode}
      onClose={onClose}
    />
  );
}

function StockManualDialogInner({
  ingredient,
  mode,
  onClose,
}: {
  ingredient: Ingredient;
  mode: StockManualMode;
  onClose: () => void;
}) {
  const isAdjustment = mode === 'adjustment';
  const adjust = useAdjustStock(ingredient.id);
  const loss = useRegisterStockLoss(ingredient.id);
  const mutation = isAdjustment ? adjust : loss;

  const [quantity, setQuantity] = useState(
    isAdjustment ? String(ingredient.stock).replace('.', ',') : '',
  );
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ quantity?: string; reason?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setApiError(null);
    const nextErrors: { quantity?: string; reason?: string } = {};
    const parsed = parseDecimal(quantity);

    if (parsed === undefined) {
      nextErrors.quantity = isAdjustment
        ? 'Informe o saldo contado'
        : 'Informe a quantidade da perda';
    } else if (isAdjustment && parsed < 0) {
      nextErrors.quantity = 'O saldo contado não pode ser negativo';
    } else if (!isAdjustment && parsed <= 0) {
      nextErrors.quantity = 'A quantidade da perda deve ser maior que zero';
    }

    if (!reason.trim()) {
      nextErrors.reason = isAdjustment
        ? 'Informe o motivo do ajuste'
        : 'Informe o motivo da perda';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await mutation.mutateAsync({ quantity: parsed as number, reason: reason.trim() });
      onClose();
    } catch (error) {
      setApiError(extractApiError(error));
    }
  };

  const description = isAdjustment
    ? 'Defina o saldo contado no inventário. O sistema registra a diferença como ajuste auditável.'
    : 'Registre uma perda de estoque. O sistema subtrai a quantidade informada e exige um motivo.';

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {isAdjustment ? 'Ajustar inventário' : 'Registrar perda'} —{' '}
            {ingredient.name}
            <StockMovementTypeBadge type={isAdjustment ? 'ADJUSTMENT' : 'LOSS'} />
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="stock-manual-quantity">
            {isAdjustment ? 'Saldo contado' : 'Quantidade da perda'} (
            {ingredient.unit})
          </Label>
          <Input
            id="stock-manual-quantity"
            className="h-11"
            inputMode="decimal"
            value={quantity}
            onChange={(event) => {
              setQuantity(event.target.value);
              setErrors((prev) => ({ ...prev, quantity: undefined }));
            }}
          />
          {errors.quantity ? (
            <p className="text-xs text-destructive">{errors.quantity}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="stock-manual-reason">Motivo</Label>
          <Input
            id="stock-manual-reason"
            className="h-11"
            value={reason}
            placeholder={
              isAdjustment
                ? 'Ex.: contagem física do turno'
                : 'Ex.: validade vencida, quebra na entrega'
            }
            onChange={(event) => {
              setReason(event.target.value);
              setErrors((prev) => ({ ...prev, reason: undefined }));
            }}
          />
          {errors.reason ? (
            <p className="text-xs text-destructive">{errors.reason}</p>
          ) : null}
        </div>

        {apiError ? (
          <p role="alert" className="text-sm text-destructive">
            {apiError}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            className="h-11"
            disabled={mutation.isPending}
            onClick={handleSubmit}
          >
            {isAdjustment ? 'Salvar ajuste' : 'Registrar perda'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
