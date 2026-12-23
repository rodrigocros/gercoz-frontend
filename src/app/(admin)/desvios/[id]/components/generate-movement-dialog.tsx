'use client';

import { useEffect, useState } from 'react';
import {
  useGenerateDeviationMovement,
} from '@/hooks/use-deviations';
import {
  buildGenerateDeviationMovementInput,
  deviationMovementTypeLabel,
  validateGenerateDeviationMovement,
} from '@/lib/deviation';
import { extractApiError } from '@/lib/api-error';
import type {
  DeviationDetail,
  DeviationMovementType,
  GenerateDeviationMovementValues,
} from '@/types/deviation';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const MOVEMENT_TYPES: { value: DeviationMovementType; label: string }[] = [
  { value: 'LOSS', label: 'Perda' },
  { value: 'ADJUSTMENT', label: 'Ajuste' },
];

const initialValues = (
  deviation: DeviationDetail,
): GenerateDeviationMovementValues => ({
  type: 'LOSS',
  quantity:
    deviation.impactedQuantity === null
      ? ''
      : String(deviation.impactedQuantity).replace('.', ','),
  notes: '',
});

interface Props {
  deviation: DeviationDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function GenerateMovementDialog({
  deviation,
  open,
  onOpenChange,
}: Props) {
  const generate = useGenerateDeviationMovement();
  const [values, setValues] = useState<GenerateDeviationMovementValues>(() =>
    initialValues(deviation),
  );
  const [errors, setErrors] = useState<
    ReturnType<typeof validateGenerateDeviationMovement>
  >({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(initialValues(deviation));
      setErrors({});
      setError(null);
    }
    // Reseta apenas ao abrir; edições em andamento não devem ser perdidas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const updateField = (
    field: keyof GenerateDeviationMovementValues,
    value: string,
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const handleConfirm = async () => {
    setError(null);
    const nextErrors = validateGenerateDeviationMovement(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await generate.mutateAsync({
        id: deviation.id,
        ...buildGenerateDeviationMovementInput(values),
      });
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const ingredient = deviation.ingredient;
  const unit = ingredient?.unit ? ` ${ingredient.unit}` : '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Gerar movimentação de estoque</DialogTitle>
          <DialogDescription>
            {ingredient
              ? `Será registrada uma saída de estoque para ${ingredient.name}, vinculada ao desvio ${deviation.code}.`
              : `Será registrada uma movimentação vinculada ao desvio ${deviation.code}.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="dev-movement-type">Tipo</Label>
            <Select
              items={MOVEMENT_TYPES}
              value={values.type}
              onValueChange={(value) =>
                updateField(
                  'type',
                  (value as DeviationMovementType) ?? 'LOSS',
                )
              }
            >
              <SelectTrigger id="dev-movement-type" className="h-11 w-full">
                <SelectValue>
                  {deviationMovementTypeLabel(values.type)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {MOVEMENT_TYPES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.type ? (
              <p className="text-xs text-destructive">{errors.type}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="dev-movement-quantity">
              Quantidade{unit ? ` (${ingredient?.unit})` : ''}
            </Label>
            <Input
              id="dev-movement-quantity"
              className="h-11"
              inputMode="decimal"
              value={values.quantity}
              onChange={(event) =>
                updateField('quantity', event.target.value)
              }
            />
            {errors.quantity ? (
              <p className="text-xs text-destructive">{errors.quantity}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="dev-movement-notes">Observação (opcional)</Label>
            <Input
              id="dev-movement-notes"
              className="h-11"
              value={values.notes}
              placeholder="Ex.: descarte após reprovação"
              onChange={(event) => updateField('notes', event.target.value)}
            />
          </div>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            className="h-11"
            disabled={generate.isPending}
            onClick={handleConfirm}
          >
            Confirmar movimentação
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
