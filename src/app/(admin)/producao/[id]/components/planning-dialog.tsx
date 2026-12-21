'use client';

import { useState, useEffect } from 'react';
import {
  useCalculateProductionPreview,
  useUpdateProductionOrder,
} from '@/hooks/use-production';
import {
  applyPlanningCostPreview,
  buildPlanningInput,
  planningMetaInput,
  validatePlanning,
} from '@/lib/production';
import { extractApiError, isConflictError } from '@/lib/api-error';
import { isoToDateTimeLocal } from '@/lib/datetime';
import type {
  PlanningValues,
  ProductionOrderDetail,
  ProductionPreview,
  ProductionPreviewInput,
} from '@/types/production';
import { TotalsSummary } from '@/components/calculation-memory';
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

type PlanningErrors = ReturnType<typeof validatePlanning>;

const formatDecimalInput = (value: number | null): string =>
  value === null ? '' : String(value).replace('.', ',');

const initialValues = (order: ProductionOrderDetail): PlanningValues => ({
  targetMode:
    order.plannedWeight !== null && order.plannedPortions === null
      ? 'weight'
      : 'portions',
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
  error?: string;
}

function Field({
  id,
  label,
  value,
  onChange,
  inputMode,
  type,
  error,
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
        aria-invalid={error ? true : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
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
  const preview = useCalculateProductionPreview();
  const [values, setValues] = useState<PlanningValues>(() =>
    initialValues(order),
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const [costsDirty, setCostsDirty] = useState(false);
  const [previewResult, setPreviewResult] = useState<ProductionPreview | null>(
    null,
  );
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [errors, setErrors] = useState<PlanningErrors>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(initialValues(order));
      setCostsDirty(false);
      setPreviewResult(null);
      setPreviewError(null);
      setErrors({});
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const yieldUnit = order.revision.yieldUnit.toLowerCase();

  const handlePreview = async () => {
    setPreviewError(null);
    const nextErrors = validatePlanning(values);
    const metaError =
      values.targetMode === 'portions'
        ? nextErrors.plannedPortions
        : nextErrors.plannedWeight;
    if (metaError) {
      setPreviewError(metaError);
      return;
    }

    const meta = planningMetaInput(values);
    const input: ProductionPreviewInput = {
      revisionId: order.sheetRevisionId,
      ...meta,
    };

    try {
      const result = (await preview.mutateAsync(input)) as ProductionPreview;
      setPreviewResult(
        costsDirty
          ? applyPlanningCostPreview(
              result,
              values,
              order.revision.leftoverPolicy,
            )
          : result,
      );
    } catch (err) {
      setPreviewError(extractApiError(err));
    }
  };

  const handleSave = async () => {
    setError(null);
    const nextErrors = validatePlanning(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    try {
      await update.mutateAsync({
        id: order.id,
        ...buildPlanningInput(order, values, { includeCosts: costsDirty }),
      });
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  const updateField = (field: keyof PlanningValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field === 'packagingCost' || field === 'otherCosts') {
      setCostsDirty(true);
    }
    setPreviewResult(null);
    setPreviewError(null);
    if (error) setError(null);
    if (errors[field as keyof PlanningErrors]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as keyof PlanningErrors];
        return next;
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Editar planejamento</DialogTitle>
          <DialogDescription>
            Ajuste o planejamento do lote {order.code}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label>Meta</Label>
          <div className="flex gap-2">
            <Button
              type="button"
              variant={values.targetMode === 'portions' ? 'default' : 'outline'}
              className="h-11"
              aria-pressed={values.targetMode === 'portions'}
              onClick={() =>
                updateField(
                  'targetMode',
                  'portions',
                )
              }
            >
              Porções
            </Button>
            <Button
              type="button"
              variant={values.targetMode === 'weight' ? 'default' : 'outline'}
              className="h-11"
              aria-pressed={values.targetMode === 'weight'}
              onClick={() => updateField('targetMode', 'weight')}
            >
              Peso
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {values.targetMode === 'portions' ? (
            <Field
              id="pp-portions"
              label="Porções planejadas"
              inputMode="numeric"
              value={values.plannedPortions}
              onChange={(v) => updateField('plannedPortions', v)}
              error={errors.plannedPortions}
            />
          ) : (
            <Field
              id="pp-weight"
              label={`Peso planejado (${yieldUnit})`}
              inputMode="decimal"
              value={values.plannedWeight}
              onChange={(v) => updateField('plannedWeight', v)}
              error={errors.plannedWeight}
            />
          )}
          <Field
            id="pp-packaging"
            label="Custo de embalagem"
            inputMode="decimal"
            value={values.packagingCost}
            onChange={(v) => updateField('packagingCost', v)}
            error={errors.packagingCost}
          />
          <Field
            id="pp-other-costs"
            label="Outros custos"
            inputMode="decimal"
            value={values.otherCosts}
            onChange={(v) => updateField('otherCosts', v)}
            error={errors.otherCosts}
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
            error={errors.batches}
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

        <div className="space-y-2">
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            disabled={preview.isPending}
            onClick={handlePreview}
          >
            Calcular prévia da meta
          </Button>
          {previewError ? (
            <p role="alert" className="text-sm text-destructive">
              {previewError}
            </p>
          ) : null}
          {previewResult ? (
            <section className="space-y-2 rounded-lg border border-border p-3">
              <h3 className="text-sm font-semibold">Prévia da meta</h3>
              <TotalsSummary totals={previewResult} />
            </section>
          ) : null}
        </div>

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
