'use client';

import { useState, useEffect } from 'react';
import { useUpdateProductionOrder } from '@/hooks/use-production';
import { buildPlanningInput } from '@/lib/production';
import { extractApiError } from '@/lib/api-error';
import { isoToDateTimeLocal } from '@/lib/datetime';
import type { PlanningValues, ProductionOrderDetail } from '@/types/production';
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

interface PlanningDialogProps {
  order: ProductionOrderDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConflict?: () => void;
}

const isConflict = (error: unknown): boolean =>
  (error as { response?: { status?: number } }).response?.status === 409;

const formatDecimalInput = (value: number | null): string =>
  value === null ? '' : String(value).replace('.', ',');

const initialValues = (order: ProductionOrderDetail): PlanningValues => ({
  plannedPortions: order.plannedPortions?.toString() ?? '',
  plannedWeight: formatDecimalInput(order.plannedWeight),
  packagingCost: formatDecimalInput(order.packagingCost),
  otherCosts: formatDecimalInput(order.otherCosts),
  equipment: order.equipment ?? '',
  program: order.program ?? '',
  gn: order.gn ?? '',
  batches: order.batches?.toString() ?? '',
  shift: order.shift ?? '',
  team: order.team ?? '',
  startAt: isoToDateTimeLocal(order.startAt),
  notes: order.notes ?? '',
});

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputMode?: 'numeric' | 'decimal';
  type?: string;
}

function Field({
  id,
  label,
  value,
  onChange,
  inputMode,
  type,
}: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        inputMode={inputMode}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export default function PlanningDialog({
  order,
  open,
  onOpenChange,
  onConflict,
}: PlanningDialogProps) {
  const update = useUpdateProductionOrder();
  const [values, setValues] = useState<PlanningValues>(() =>
    initialValues(order),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(initialValues(order));
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const yieldUnit = order.revision.yieldUnit.toLowerCase();

  const handleSave = async () => {
    setError(null);
    try {
      await update.mutateAsync({
        id: order.id,
        ...buildPlanningInput(order, values),
      });
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
      if (isConflict(err)) onConflict?.();
    }
  };

  const updateField = (field: keyof PlanningValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar planejamento</DialogTitle>
          <DialogDescription>
            Ajuste o planejamento do lote {order.code}.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            id="pp-portions"
            label="Porções planejadas"
            inputMode="numeric"
            value={values.plannedPortions}
            onChange={(v) => updateField('plannedPortions', v)}
          />
          <Field
            id="pp-weight"
            label={`Peso planejado (${yieldUnit})`}
            inputMode="decimal"
            value={values.plannedWeight}
            onChange={(v) => updateField('plannedWeight', v)}
          />
          <Field
            id="pp-packaging"
            label="Custo de embalagem"
            inputMode="decimal"
            value={values.packagingCost}
            onChange={(v) => updateField('packagingCost', v)}
          />
          <Field
            id="pp-other-costs"
            label="Outros custos"
            inputMode="decimal"
            value={values.otherCosts}
            onChange={(v) => updateField('otherCosts', v)}
          />
          <Field
            id="pp-equipment"
            label="Equipamento"
            value={values.equipment}
            onChange={(v) => updateField('equipment', v)}
          />
          <Field
            id="pp-program"
            label="Programa"
            value={values.program}
            onChange={(v) => updateField('program', v)}
          />
          <Field
            id="pp-gn"
            label="GN"
            value={values.gn}
            onChange={(v) => updateField('gn', v)}
          />
          <Field
            id="pp-batches"
            label="Bateladas"
            inputMode="numeric"
            value={values.batches}
            onChange={(v) => updateField('batches', v)}
          />
          <Field
            id="pp-shift"
            label="Turno"
            value={values.shift}
            onChange={(v) => updateField('shift', v)}
          />
          <Field
            id="pp-team"
            label="Equipe"
            value={values.team}
            onChange={(v) => updateField('team', v)}
          />
          <Field
            id="pp-start"
            label="Início"
            type="datetime-local"
            value={values.startAt}
            onChange={(v) => updateField('startAt', v)}
          />
        </div>

        <Field
          id="pp-notes"
          label="Observações"
          value={values.notes}
          onChange={(v) => updateField('notes', v)}
        />

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            className="h-11"
            disabled={update.isPending}
            onClick={handleSave}
          >
            Salvar planejamento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
