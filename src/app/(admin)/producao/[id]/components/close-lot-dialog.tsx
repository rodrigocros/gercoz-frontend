'use client';

import { useEffect, useState } from 'react';
import {
  useCloseProductionOrder,
  useConsumptionPreview,
} from '@/hooks/use-production';
import {
  buildCloseLotInput,
  initialCloseLotValues,
  outputKey,
  validateCloseLot,
  type CloseLotErrors,
  type OutputFieldErrors,
} from '@/lib/production';
import { formatBRL, formatQuantity, parseDecimal } from '@/lib/number';
import { extractApiError, isConflictError } from '@/lib/api-error';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Badge } from '@/components/ui/badge';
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
  CloseLotValues,
  ConsumptionPreviewOutput,
  OutputQuantityValues,
  ProductionOrderDetail,
  ProductionOutputDetail,
} from '@/types/production';

interface CloseLotDialogProps {
  order: ProductionOrderDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConflict?: () => void;
}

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

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputMode?: 'numeric' | 'decimal';
  error?: string;
}

function Field({
  id,
  label,
  value,
  onChange,
  inputMode,
  error,
}: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        inputMode={inputMode}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

const findPreviewOutput = (
  previewOutputs: ConsumptionPreviewOutput[],
  output: ProductionOutputDetail,
): ConsumptionPreviewOutput | undefined =>
  previewOutputs.find(
    (item) =>
      item.sheetOutputId === (output.sheetOutputId ?? output.id) ||
      item.itemId === output.itemId,
  );

export default function CloseLotDialog({
  order,
  open,
  onOpenChange,
  onConflict,
}: CloseLotDialogProps) {
  const close = useCloseProductionOrder();
  const preview = useConsumptionPreview(order.id, open);
  const outputs = order.outputs ?? [];
  const [values, setValues] = useState<CloseLotValues>(() =>
    initialCloseLotValues(order),
  );
  const [errors, setErrors] = useState<CloseLotErrors>({ outputs: {} });
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmDivergence, setConfirmDivergence] = useState(false);

  useEffect(() => {
    if (open) {
      setValues(initialCloseLotValues(order));
      setErrors({ outputs: {} });
      setError(null);
      setConfirmOpen(false);
      setConfirmDivergence(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const previewItems = preview.data?.items ?? [];
  const previewOutputs = preview.data?.outputs ?? [];
  const blockedByZeroConsumption =
    preview.data !== undefined &&
    previewItems.some((item) => item.plannedQuantity > 0) &&
    !preview.data.hasConsumption;
  const hasDivergence = preview.data?.hasDivergence === true;
  const divergentItems = previewItems.filter((item) => item.divergent);
  const missingPriceNames = order.consumptions
    .filter((consumption) => consumption.priceMissing)
    .map((consumption) => consumption.ingredientName);

  const updateTopField = (
    field: 'leftoverDestination' | 'packagingCost' | 'otherCosts' | 'notes',
    value: string,
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const updateOutputField = (
    key: string,
    field: keyof OutputQuantityValues,
    value: string,
  ) => {
    setValues((prev) => ({
      ...prev,
      outputs: {
        ...prev.outputs,
        [key]: {
          ...(prev.outputs[key] ?? emptyOutputValues()),
          [field]: value,
        },
      },
    }));
    if (error) setError(null);
  };

  const handleReview = () => {
    setError(null);
    if (preview.isLoading || preview.isError || blockedByZeroConsumption) return;
    const nextErrors = validateCloseLot(values, outputs);
    setErrors(nextErrors);
    const hasErrors =
      Boolean(nextErrors.general) ||
      Boolean(nextErrors.packagingCost) ||
      Boolean(nextErrors.otherCosts) ||
      Object.keys(nextErrors.outputs).length > 0;
    if (hasErrors) return;
    if (hasDivergence && !confirmDivergence) {
      setError('Confirme o consumo divergente do previsto para fechar o lote.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setError(null);
    try {
      await close.mutateAsync({
        id: order.id,
        ...buildCloseLotInput(values, outputs, confirmDivergence),
      });
      setConfirmOpen(false);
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
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Fechar lote</DialogTitle>
            <DialogDescription>
              Informe o resultado de cada saída do lote {order.code}.
            </DialogDescription>
          </DialogHeader>

          {preview.isLoading ? (
            <p className="text-sm text-muted-foreground">
              Carregando consumo...
            </p>
          ) : preview.isError ? (
            <div className="space-y-2">
              <p role="alert" className="text-sm text-destructive">
                {extractApiError(preview.error)}
              </p>
              <Button
                type="button"
                variant="outline"
                className="h-9"
                onClick={() => preview.refetch?.()}
              >
                Tentar novamente
              </Button>
            </div>
          ) : null}

          {blockedByZeroConsumption ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              Nenhum consumo registrado. Registre o consumo dos insumos ou
              cancele o lote.
            </p>
          ) : null}

          {preview.data ? (
            <div className="space-y-1 rounded-lg border p-3 text-sm">
              <p>
                Consumo registrado: {order.consumptions.length}{' '}
                {order.consumptions.length === 1 ? 'item' : 'itens'}
              </p>
              <p>
                Custo atual dos consumos e custos do lote:{' '}
                {formatBRL(order.summary.costTotal)}
              </p>
              <p className="text-muted-foreground">
                O custo final por saída é calculado ao fechar.
              </p>
            </div>
          ) : null}

          {!order.summary.costComplete ? (
            <p role="status" className="text-sm text-amber-600">
              Custo incompleto: insumos sem preço
              {missingPriceNames.length > 0
                ? `: ${missingPriceNames.join(', ')}`
                : '.'}
            </p>
          ) : (
            <p role="status" className="text-sm text-emerald-700">
              Custo completo
            </p>
          )}

          {hasDivergence ? (
            <div className="space-y-2 rounded-lg border p-3">
              <p className="text-sm font-medium">
                Consumo divergente do previsto
              </p>
              <ul className="space-y-1 text-sm">
                {divergentItems.map((item) => (
                  <li key={item.ingredientId}>
                    {`${item.ingredientName}: previsto ${formatQuantity(
                      item.plannedQuantity,
                      item.unit,
                    )}, registrado ${formatQuantity(
                      item.recordedQuantity,
                      item.unit,
                    )}`}
                  </li>
                ))}
              </ul>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={confirmDivergence}
                  onChange={(event) => {
                    setConfirmDivergence(event.target.checked);
                    if (error) setError(null);
                  }}
                />
                <span>
                  Confirmo fechar com consumo divergente do previsto
                </span>
              </label>
            </div>
          ) : null}

          {errors.general ? (
            <p role="alert" className="text-sm text-destructive">
              {errors.general}
            </p>
          ) : null}

          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Saídas do lote</h3>
            {previewOutputs.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                Custos estimados por saída
              </p>
            ) : null}

            {outputs.map((output) => {
              const key = outputKey(output);
              const entry = values.outputs[key] ?? emptyOutputValues();
              const fieldErrors: OutputFieldErrors = errors.outputs[key] ?? {};
              const previewOutput = findPreviewOutput(previewOutputs, output);
              const unit = UNIT_LABELS[output.unit];
              const good = parseDecimal(entry.goodQuantity) ?? 0;
              const abnormal = parseDecimal(entry.abnormalLossQuantity) ?? 0;
              const waste = parseDecimal(entry.wasteQuantity) ?? 0;

              return (
                <section
                  key={output.id}
                  aria-label={`Saída ${output.itemName}`}
                  className="space-y-3 rounded-lg border p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{output.itemName}</p>
                    {output.isPrimary ? (
                      <Badge variant="secondary">Principal</Badge>
                    ) : null}
                    {output.isByproduct ? (
                      <Badge variant="outline">Subproduto</Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Previsto: {formatQuantity(output.plannedQuantity, output.unit)}
                  </p>
                  {previewOutput ? (
                    <p className="text-xs text-muted-foreground">
                      Custo: {formatBRL(previewOutput.estimatedCost)} ·{' '}
                      {formatBRL(previewOutput.estimatedUnitCost)} / {unit}
                    </p>
                  ) : null}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Field
                      id={`close-output-${key}-good`}
                      label={`Quantidade boa (${unit}) — ${output.itemName}`}
                      inputMode="decimal"
                      value={entry.goodQuantity}
                      onChange={(value) =>
                        updateOutputField(key, 'goodQuantity', value)
                      }
                      error={fieldErrors.goodQuantity}
                    />
                    <Field
                      id={`close-output-${key}-abnormal`}
                      label={`Perda anormal (${unit}) — ${output.itemName}`}
                      inputMode="decimal"
                      value={entry.abnormalLossQuantity}
                      onChange={(value) =>
                        updateOutputField(key, 'abnormalLossQuantity', value)
                      }
                      error={fieldErrors.abnormalLossQuantity}
                    />
                    <Field
                      id={`close-output-${key}-waste`}
                      label={`Descarte (${unit}) — ${output.itemName}`}
                      inputMode="decimal"
                      value={entry.wasteQuantity}
                      onChange={(value) =>
                        updateOutputField(key, 'wasteQuantity', value)
                      }
                      error={fieldErrors.wasteQuantity}
                    />
                  </div>

                  <Field
                    id={`close-output-${key}-notes`}
                    label={`Motivo/Observações — ${output.itemName}`}
                    value={entry.notes}
                    onChange={(value) =>
                      updateOutputField(key, 'notes', value)
                    }
                  />

                  <p className="text-xs text-muted-foreground">
                    Resumo: boa {formatQuantity(good, output.unit)} · perda
                    anormal {formatQuantity(abnormal, output.unit)} · descarte{' '}
                    {formatQuantity(waste, output.unit)}
                  </p>
                </section>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              id="close-packaging"
              label="Custo de embalagem"
              inputMode="decimal"
              value={values.packagingCost}
              onChange={(value) =>
                updateTopField('packagingCost', value)
              }
              error={errors.packagingCost}
            />
            <Field
              id="close-other-costs"
              label="Outros custos"
              inputMode="decimal"
              value={values.otherCosts}
              onChange={(value) => updateTopField('otherCosts', value)}
              error={errors.otherCosts}
            />
            <Field
              id="close-leftover-destination"
              label="Destino da sobra"
              value={values.leftoverDestination}
              onChange={(value) =>
                updateTopField('leftoverDestination', value)
              }
            />
          </div>

          <Field
            id="close-notes"
            label="Observações do lote"
            value={values.notes}
            onChange={(value) => updateTopField('notes', value)}
          />

          {error && !confirmOpen ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              className="h-11"
              disabled={
                close.isPending ||
                preview.isLoading ||
                preview.isError ||
                blockedByZeroConsumption
              }
              onClick={handleReview}
            >
              Fechar lote
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        title="Fechar lote?"
        description="O lote não poderá mais receber consumo."
        confirmLabel="Fechar"
        error={error ?? undefined}
        confirmDisabled={close.isPending}
        onConfirm={handleConfirm}
        onOpenChange={setConfirmOpen}
      />
    </>
  );
}
