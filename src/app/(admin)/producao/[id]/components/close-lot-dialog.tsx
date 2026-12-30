'use client';

import { useEffect, useRef, useState } from 'react';
import {
  fetchAllocationPreview,
  useAllocationPreview,
  useCloseProductionOrder,
  useConsumptionPreview,
} from '@/hooks/use-production';
import {
  buildAllocationPreviewInput,
  buildCloseLotInput,
  initialCloseLotValues,
  outputKey,
  outputSnapshotSignature,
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
  CloseAllocationPreview,
  CloseAllocationPreviewOutput,
  CloseLotValues,
  CloseProductionOrderInput,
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
  previewOutputs: CloseAllocationPreviewOutput[],
  output: ProductionOutputDetail,
): CloseAllocationPreviewOutput | undefined =>
  previewOutputs.find(
    (item) =>
      item.sheetOutputId === (output.sheetOutputId ?? output.id) ||
      item.itemId === output.itemId,
  );

const ALLOCATION_DEBOUNCE_MS = 100;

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
  const [debouncedPreviewInput, setDebouncedPreviewInput] =
    useState<CloseProductionOrderInput | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [debounceCycle, setDebounceCycle] = useState(0);
  const [confirmedPreview, setConfirmedPreview] = useState<{
    inputKey: string;
    data: CloseAllocationPreview;
  } | null>(null);
  const previewInput = buildAllocationPreviewInput(values, outputs, order);
  const previewInputKey = previewInput ? JSON.stringify(previewInput) : '';
  const latestPreviewInputKey = useRef(previewInputKey);
  latestPreviewInputKey.current = open ? previewInputKey : '';
  const openRef = useRef(open);
  openRef.current = open;
  const statusRef = useRef(order.status);
  statusRef.current = order.status;
  const reviewRequestId = useRef(0);
  const reviewedPreviewKeyRef = useRef('');

  const snapshotSignature = outputSnapshotSignature(order);

  useEffect(() => {
    reviewRequestId.current += 1;
    if (open) {
      reviewedPreviewKeyRef.current = '';
      setValues(initialCloseLotValues(order));
      setErrors({ outputs: {} });
      setError(null);
      setConfirmOpen(false);
      setConfirmDivergence(false);
      setDebouncedPreviewInput(null);
      setReviewing(false);
      setConfirmedPreview(null);
    } else {
      latestPreviewInputKey.current = '';
      reviewedPreviewKeyRef.current = '';
      setConfirmOpen(false);
      setDebouncedPreviewInput(null);
      setReviewing(false);
      setConfirmedPreview(null);
    }
    return () => {
      reviewRequestId.current += 1;
      latestPreviewInputKey.current = '';
      reviewedPreviewKeyRef.current = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, snapshotSignature]);

  useEffect(() => {
    if (order.status !== 'IN_PROGRESS') {
      reviewRequestId.current += 1;
      latestPreviewInputKey.current = '';
      reviewedPreviewKeyRef.current = '';
      setConfirmOpen(false);
      setReviewing(false);
      setConfirmedPreview(null);
      if (open) onOpenChange(false);
    }
  }, [open, order.status, onOpenChange]);

  useEffect(() => {
    if (reviewedPreviewKeyRef.current !== previewInputKey) {
      reviewedPreviewKeyRef.current = '';
    }
    reviewRequestId.current += 1;
    setConfirmedPreview(null);
    setReviewing(false);
  }, [previewInputKey]);

  useEffect(() => {
    if (!open || !previewInputKey) {
      setDebouncedPreviewInput(null);
      return;
    }
    const timer = setTimeout(() => {
      if (reviewedPreviewKeyRef.current === previewInputKey) return;
      setDebouncedPreviewInput(
        JSON.parse(previewInputKey) as CloseProductionOrderInput,
      );
    }, ALLOCATION_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [open, previewInputKey, debounceCycle]);

  const allocationPreview = useAllocationPreview(
    order.id,
    open ? debouncedPreviewInput : null,
    open,
  );
  const allocation = allocationPreview.isError
    ? undefined
    : allocationPreview.data;
  const confirmedAllocation =
    confirmOpen && confirmedPreview?.inputKey === previewInputKey
      ? confirmedPreview.data
      : undefined;

  const previewItems = preview.data?.items ?? [];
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

  const handleReview = async () => {
    setError(null);
    if (reviewing) return;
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
    if (!previewInput) {
      setError(
        'Informe quantidades e custos válidos para calcular o custo final por saída.',
      );
      return;
    }
    const inputKey = JSON.stringify(previewInput);
    const requestId = reviewRequestId.current + 1;
    reviewRequestId.current = requestId;
    reviewedPreviewKeyRef.current = inputKey;
    setConfirmedPreview(null);
    setReviewing(true);
    const isCurrentReview = (): boolean =>
      requestId === reviewRequestId.current &&
      latestPreviewInputKey.current === inputKey &&
      openRef.current &&
      statusRef.current === 'IN_PROGRESS';
    try {
      const data = await fetchAllocationPreview(order.id, previewInput);
      if (!isCurrentReview()) return;
      setConfirmedPreview({ inputKey, data });
      setConfirmOpen(true);
    } catch (err) {
      if (!isCurrentReview()) return;
      reviewedPreviewKeyRef.current = '';
      setDebounceCycle((cycle) => cycle + 1);
      setConfirmedPreview(null);
      setError(
        `Não foi possível calcular o custo final por saída: ${extractApiError(err)}`,
      );
    } finally {
      if (requestId === reviewRequestId.current) setReviewing(false);
    }
  };

  const handleConfirm = async () => {
    setError(null);
    if (!openRef.current || statusRef.current !== 'IN_PROGRESS') return;
    if (!confirmedAllocation) {
      setError(
        'Recalcule o custo final por saída antes de confirmar o fechamento.',
      );
      return;
    }
    try {
      await close.mutateAsync({
        id: order.id,
        ...buildCloseLotInput(values, outputs, confirmDivergence, order),
      });
      setConfirmOpen(false);
      setConfirmedPreview(null);
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
      if (isConflictError(err)) {
        setConfirmedPreview(null);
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
                O custo final por saída é atualizado conforme as quantidades e
                custos informados.
              </p>
            </div>
          ) : null}

          {allocationPreview.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">
              Calculando custo final por saída...
            </p>
          ) : allocationPreview.isError ? (
            <p role="status" className="text-sm text-destructive">
              Não foi possível calcular o custo final por saída:{' '}
              {extractApiError(allocationPreview.error)}
            </p>
          ) : null}

          {allocation ? (
            <section
              aria-label="Resumo do custo final"
              className="space-y-1 rounded-lg border p-3 text-sm"
            >
              <p>
                Custo total do lote: {formatBRL(allocation.totalCost)} · Total
                rateado: {formatBRL(allocation.totalAllocated)}
              </p>
              <p>
                Perda anormal: {formatBRL(allocation.abnormalLossCost)} ·
                Descarte: {formatBRL(allocation.wasteCost)}
              </p>
              {!allocation.costComplete ? (
                <p role="status" className="text-amber-600">
                  Custo final incompleto
                  {allocation.missingPrices.length > 0
                    ? `: ${allocation.missingPrices.join(', ')}`
                    : '.'}
                </p>
              ) : (
                <p className="text-emerald-700">Custo final completo</p>
              )}
            </section>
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

            {outputs.map((output) => {
              const key = outputKey(output);
              const entry = values.outputs[key] ?? emptyOutputValues();
              const fieldErrors: OutputFieldErrors = errors.outputs[key] ?? {};
              const finalOutput = allocation
                ? findPreviewOutput(allocation.outputs, output)
                : undefined;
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
                  {finalOutput ? (
                    <div
                      aria-label={`Custo final — ${output.itemName}`}
                      className="space-y-1 rounded-md border p-2 text-xs"
                    >
                      <p className="font-medium">
                        Custo final (boa): {formatBRL(finalOutput.goodCost)} ·{' '}
                        {formatBRL(finalOutput.unitCost)} / {unit}
                      </p>
                      <p>
                        Perda anormal:{' '}
                        {formatQuantity(
                          finalOutput.abnormalQuantity,
                          output.unit,
                        )}{' '}
                        · {formatBRL(finalOutput.abnormalLossCost)}
                      </p>
                      <p>
                        Descarte:{' '}
                        {formatQuantity(finalOutput.wasteQuantity, output.unit)}{' '}
                        · {formatBRL(finalOutput.wasteCost)}
                      </p>
                    </div>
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

          {reviewing ? (
            <p role="status" className="text-sm text-muted-foreground">
              Calculando custo final para confirmar...
            </p>
          ) : null}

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
                blockedByZeroConsumption ||
                reviewing
              }
              aria-busy={reviewing}
              onClick={handleReview}
            >
              Fechar lote
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={open && confirmOpen}
        title="Fechar lote?"
        description={
          <span className="block space-y-2">
            <span className="block">
              O lote não poderá mais receber consumo.
            </span>
            {confirmedAllocation ? (
              <span
                aria-label="Resumo de custos do fechamento"
                className="block space-y-1 text-xs"
              >
                <span className="block">
                  Custo total: {formatBRL(confirmedAllocation.totalCost)} ·
                  Total rateado:{' '}
                  {formatBRL(confirmedAllocation.totalAllocated)}
                </span>
                <span className="block">
                  Perda anormal:{' '}
                  {formatBRL(confirmedAllocation.abnormalLossCost)} · Descarte:{' '}
                  {formatBRL(confirmedAllocation.wasteCost)}
                </span>
                {confirmedAllocation.outputs.map((output) => (
                  <span key={output.sheetOutputId} className="block">
                    {output.itemName}: boa {formatBRL(output.goodCost)} ·{' '}
                    {formatBRL(output.unitCost)} /{' '}
                    {UNIT_LABELS[output.unit]} · perda anormal{' '}
                    {formatBRL(output.abnormalLossCost)} · descarte{' '}
                    {formatBRL(output.wasteCost)}
                  </span>
                ))}
              </span>
            ) : (
              <span className="block text-xs text-destructive">
                Custo final indisponível para os valores atuais. Recalcule o
                fechamento.
              </span>
            )}
          </span>
        }
        confirmLabel="Fechar"
        error={error ?? undefined}
        confirmDisabled={
          close.isPending || reviewing || !confirmedAllocation
        }
        onConfirm={handleConfirm}
        onOpenChange={setConfirmOpen}
      />
    </>
  );
}
