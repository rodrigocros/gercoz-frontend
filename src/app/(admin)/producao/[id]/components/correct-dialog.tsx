'use client';

import { useEffect, useState } from 'react';
import { useCorrectProductionOrder } from '@/hooks/use-production';
import {
  buildCorrectInput,
  calculatedLeftover,
  validateCorrect,
} from '@/lib/production';
import { formatQuantity, parseDecimal } from '@/lib/number';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { CorrectValues, ProductionOrderDetail } from '@/types/production';

interface CorrectDialogProps {
  order: ProductionOrderDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConflict?: () => void;
}

type CorrectErrors = ReturnType<typeof validateCorrect>;

const formatDecimalInput = (value: number | null): string =>
  value === null ? '' : String(value).replace('.', ',');

const initialValues = (order: ProductionOrderDetail): CorrectValues => ({
  actualWeight: formatDecimalInput(order.actualWeight),
  actualPortions: order.actualPortions?.toString() ?? '',
  rejectedPortions: order.rejectedPortions?.toString() ?? '',
  leftoverDestination: order.leftoverDestination ?? '',
  packagingCost: formatDecimalInput(order.packagingCost),
  otherCosts: formatDecimalInput(order.otherCosts),
  notes: order.notes ?? '',
  equipment: order.equipment ?? '',
  program: order.program ?? '',
  gn: order.gn ?? '',
  batches: order.batches?.toString() ?? '',
  shift: order.shift ?? '',
  team: order.team ?? '',
});

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputMode?: 'numeric' | 'decimal';
  error?: string;
  readOnly?: boolean;
}

function Field({
  id,
  label,
  value,
  onChange,
  inputMode,
  error,
  readOnly,
}: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        inputMode={inputMode}
        readOnly={readOnly}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

export default function CorrectDialog({
  order,
  open,
  onOpenChange,
  onConflict,
}: CorrectDialogProps) {
  const correct = useCorrectProductionOrder();
  const [values, setValues] = useState<CorrectValues>(() =>
    initialValues(order),
  );
  const [errors, setErrors] = useState<CorrectErrors>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(initialValues(order));
      setErrors({});
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const updateField = (field: keyof CorrectValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const revisionContext = {
    standardPortion: order.revision.standardPortion,
    portionUnit: order.revision.portionUnit,
    yieldUnit: order.revision.yieldUnit,
  };

  const initial = initialValues(order);
  const weightOrPortionsChanged =
    values.actualWeight.trim() !== initial.actualWeight.trim() ||
    values.actualPortions.trim() !== initial.actualPortions.trim();

  const weightPreview = parseDecimal(values.actualWeight);
  const portionsPreview = parseDecimal(values.actualPortions);
  let leftoverPreview: number | null = order.leftoverWeight;
  let leftoverError: string | null = null;
  if (
    weightOrPortionsChanged &&
    weightPreview !== undefined &&
    weightPreview > 0 &&
    portionsPreview !== undefined &&
    Number.isInteger(portionsPreview) &&
    portionsPreview >= 0
  ) {
    try {
      leftoverPreview =
        order.revision.standardPortion === null
          ? order.leftoverWeight
          : calculatedLeftover(
              weightPreview,
              portionsPreview,
              order.revision.standardPortion,
              order.revision.portionUnit,
              order.revision.yieldUnit,
            );
    } catch (err) {
      leftoverPreview = null;
      leftoverError = err instanceof Error ? err.message : 'Sobra inválida';
    }
  }

  const handleSave = async () => {
    setError(null);
    const nextErrors = validateCorrect(
      values,
      weightOrPortionsChanged ? revisionContext : undefined,
    );
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      const input = buildCorrectInput(order, values);
      if (!weightOrPortionsChanged) {
        delete input.actualWeight;
        delete input.actualPortions;
      }
      await correct.mutateAsync({
        id: order.id,
        ...input,
      });
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Corrigir lote</DialogTitle>
          <DialogDescription>
            Corrija os valores registrados no fechamento do lote {order.code}.
          </DialogDescription>
        </DialogHeader>

        {errors.general ? (
          <p role="alert" className="text-sm text-destructive">
            {errors.general}
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            id="correct-weight"
            label="Peso real"
            inputMode="decimal"
            value={values.actualWeight}
            onChange={(v) => updateField('actualWeight', v)}
            error={errors.actualWeight}
          />
          <Field
            id="correct-portions"
            label="Porções reais"
            inputMode="numeric"
            value={values.actualPortions}
            onChange={(v) => updateField('actualPortions', v)}
            error={errors.actualPortions}
          />
          <Field
            id="correct-rejected"
            label="Porções rejeitadas"
            inputMode="numeric"
            value={values.rejectedPortions}
            onChange={(v) => updateField('rejectedPortions', v)}
            error={errors.rejectedPortions}
          />
          <Field
            id="correct-leftover"
            label="Sobra calculada"
            value={
              leftoverPreview === null
                ? ''
                : formatQuantity(leftoverPreview, order.revision.yieldUnit)
            }
            onChange={() => undefined}
            error={leftoverError ?? errors.leftover}
            readOnly
          />
          <Field
            id="correct-leftover-destination"
            label="Destino da sobra"
            value={values.leftoverDestination}
            onChange={(v) => updateField('leftoverDestination', v)}
          />
          <Field
            id="correct-packaging"
            label="Custo de embalagem"
            inputMode="decimal"
            value={values.packagingCost}
            onChange={(v) => updateField('packagingCost', v)}
            error={errors.packagingCost}
          />
          <Field
            id="correct-other-costs"
            label="Outros custos"
            inputMode="decimal"
            value={values.otherCosts}
            onChange={(v) => updateField('otherCosts', v)}
            error={errors.otherCosts}
          />
          <Field
            id="correct-equipment"
            label="Equipamento"
            value={values.equipment}
            onChange={(v) => updateField('equipment', v)}
          />
          <Field
            id="correct-program"
            label="Programa"
            value={values.program}
            onChange={(v) => updateField('program', v)}
          />
          <Field
            id="correct-gn"
            label="GN"
            value={values.gn}
            onChange={(v) => updateField('gn', v)}
          />
          <Field
            id="correct-batches"
            label="Bateladas"
            inputMode="numeric"
            value={values.batches}
            onChange={(v) => updateField('batches', v)}
            error={errors.batches}
          />
          <Field
            id="correct-shift"
            label="Turno"
            value={values.shift}
            onChange={(v) => updateField('shift', v)}
          />
          <Field
            id="correct-team"
            label="Equipe"
            value={values.team}
            onChange={(v) => updateField('team', v)}
          />
        </div>

        <Field
          id="correct-notes"
          label="Observações"
          value={values.notes}
          onChange={(v) => updateField('notes', v)}
        />

        <p role="status" className="text-sm text-muted-foreground">
          A correção mantém o lote fechado e grava a auditoria (antes/depois).
        </p>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            className="h-11"
            disabled={correct.isPending}
            onClick={handleSave}
          >
            Salvar correção
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
