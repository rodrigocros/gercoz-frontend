'use client';

import { useEffect, useState } from 'react';
import { useCorrectProductionOrder } from '@/hooks/use-production';
import {
  buildCorrectInput,
  buildCorrectWithOutputsInput,
  calculatedLeftover,
  initialOutputValuesForOrder,
  outputKey,
  outputLossReasons,
  outputSnapshotSignature,
  validateCorrect,
  validateCorrectWithOutputs,
  type OutputFieldErrors,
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
import type { Unit } from '@/types/technical-sheet';
import type {
  CorrectValues,
  OutputQuantityValues,
  OutputValues,
  ProductionOrderDetail,
} from '@/types/production';

interface CorrectDialogProps {
  order: ProductionOrderDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConflict?: () => void;
}

type CorrectErrors = Partial<ReturnType<typeof validateCorrect>> & {
  outputs?: Record<string, OutputFieldErrors>;
};

const UNIT_LABELS: Record<Unit, string> = {
  G: 'g',
  KG: 'kg',
  ML: 'ml',
  L: 'l',
  UN: 'un',
};

const emptyOutputValues = (): OutputQuantityValues => ({
  goodQuantity: '',
  abnormalLossQuantity: '',
  wasteQuantity: '',
  notes: '',
});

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
  const outputs = order.outputs ?? [];
  const hasOutputs = outputs.length > 0;
  const [values, setValues] = useState<CorrectValues>(() =>
    initialValues(order),
  );
  const [outputValues, setOutputValues] = useState<OutputValues>(() =>
    initialOutputValuesForOrder(order),
  );
  const [errors, setErrors] = useState<CorrectErrors>({});
  const [error, setError] = useState<string | null>(null);

  const snapshotSignature = outputSnapshotSignature(order);

  useEffect(() => {
    if (open) {
      setValues(initialValues(order));
      setOutputValues(initialOutputValuesForOrder(order));
      setErrors({});
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, snapshotSignature]);

  const updateField = (field: keyof CorrectValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const updateOutputField = (
    key: string,
    field: keyof OutputQuantityValues,
    value: string,
  ) => {
    setOutputValues((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] ?? emptyOutputValues()),
        [field]: value,
      },
    }));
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
    if (hasOutputs) {
      const nextErrors = validateCorrectWithOutputs(
        values,
        outputValues,
        outputs,
      );
      setErrors(nextErrors);
      const hasErrors =
        Boolean(nextErrors.general) ||
        Boolean(nextErrors.packagingCost) ||
        Boolean(nextErrors.otherCosts) ||
        Boolean(nextErrors.rejectedPortions) ||
        Boolean(nextErrors.batches) ||
        Object.keys(nextErrors.outputs).length > 0;
      if (hasErrors) return;
      try {
        const input = buildCorrectWithOutputsInput(
          order,
          values,
          outputValues,
        );
        await correct.mutateAsync({
          id: order.id,
          ...input,
        });
        onOpenChange(false);
      } catch (err) {
        setError(extractApiError(err));
        if (isConflictError(err)) onConflict?.();
      }
      return;
    }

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

        {hasOutputs ? (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Saídas do lote</h3>
            {outputs.map((output) => {
              const key = outputKey(output);
              const entry = outputValues[key] ?? emptyOutputValues();
              const fieldErrors = errors.outputs?.[key] ?? {};
              const unit = UNIT_LABELS[output.unit];
              const lossReasons = outputLossReasons(order, output);
              return (
                <section
                  key={output.id}
                  aria-label={`Saída ${output.itemName}`}
                  className="space-y-3 rounded-lg border p-3"
                >
                  <p className="text-sm font-medium">
                    {output.itemName}
                    {output.isPrimary ? ' · Principal' : ''}
                    {output.isByproduct ? ' · Subproduto' : ''}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Field
                      id={`correct-output-${key}-good`}
                      label={`Quantidade boa (${unit}) — ${output.itemName}`}
                      inputMode="decimal"
                      value={entry.goodQuantity}
                      onChange={(v) =>
                        updateOutputField(key, 'goodQuantity', v)
                      }
                      error={fieldErrors.goodQuantity}
                    />
                    <Field
                      id={`correct-output-${key}-abnormal`}
                      label={`Perda anormal (${unit}) — ${output.itemName}`}
                      inputMode="decimal"
                      value={entry.abnormalLossQuantity}
                      onChange={(v) =>
                        updateOutputField(key, 'abnormalLossQuantity', v)
                      }
                      error={fieldErrors.abnormalLossQuantity}
                    />
                    <Field
                      id={`correct-output-${key}-waste`}
                      label={`Descarte (${unit}) — ${output.itemName}`}
                      inputMode="decimal"
                      value={entry.wasteQuantity}
                      onChange={(v) => updateOutputField(key, 'wasteQuantity', v)}
                      error={fieldErrors.wasteQuantity}
                    />
                  </div>
                  {lossReasons.abnormal.length > 0 ||
                  lossReasons.waste.length > 0 ? (
                    <div className="space-y-1 rounded-md border bg-muted/40 p-2 text-xs">
                      <p className="font-medium">Motivos registrados</p>
                      {lossReasons.abnormal.length > 0 ? (
                        <p>
                          Perda anormal: {lossReasons.abnormal.join('; ')}
                        </p>
                      ) : null}
                      {lossReasons.waste.length > 0 ? (
                        <p>Descarte: {lossReasons.waste.join('; ')}</p>
                      ) : null}
                      <p className="text-muted-foreground">
                        Os motivos existentes são preservados se as
                        observações ficarem vazias.
                      </p>
                    </div>
                  ) : null}
                  <Field
                    id={`correct-output-${key}-notes`}
                    label={`Motivo/Observações — ${output.itemName}`}
                    value={entry.notes}
                    onChange={(v) => updateOutputField(key, 'notes', v)}
                  />
                </section>
              );
            })}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {!hasOutputs ? (
            <>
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
            </>
          ) : null}
          <Field
            id="correct-rejected"
            label="Porções rejeitadas"
            inputMode="numeric"
            value={values.rejectedPortions}
            onChange={(v) => updateField('rejectedPortions', v)}
            error={errors.rejectedPortions}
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
