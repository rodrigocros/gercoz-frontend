'use client';

import { useEffect, useState } from 'react';
import {
  useCloseProductionOrder,
  useConsumptionPreview,
} from '@/hooks/use-production';
import {
  buildCloseInput,
  calculatedLeftover,
  validateClose,
} from '@/lib/production';
import { formatBRL, formatQuantity, parseDecimal } from '@/lib/number';
import { extractApiError, isConflictError } from '@/lib/api-error';
import { ConfirmDialog } from '@/components/confirm-dialog';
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
import type { CloseValues, ProductionOrderDetail } from '@/types/production';

interface CloseDialogProps {
  order: ProductionOrderDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConflict?: () => void;
}

type CloseErrors = ReturnType<typeof validateClose>;

const formatDecimalInput = (value: number | null): string =>
  value === null ? '' : String(value).replace('.', ',');

const initialValues = (order: ProductionOrderDetail): CloseValues => ({
  actualWeight: formatDecimalInput(order.actualWeight),
  actualPortions: order.actualPortions?.toString() ?? '',
  rejectedPortions: order.rejectedPortions?.toString() ?? '',
  leftoverDestination: order.leftoverDestination ?? '',
  packagingCost: formatDecimalInput(order.packagingCost),
  otherCosts: formatDecimalInput(order.otherCosts),
  notes: order.notes ?? '',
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

export default function CloseDialog({
  order,
  open,
  onOpenChange,
  onConflict,
}: CloseDialogProps) {
  const close = useCloseProductionOrder();
  const preview = useConsumptionPreview(order.id, open);
  const [values, setValues] = useState<CloseValues>(() => initialValues(order));
  const [errors, setErrors] = useState<CloseErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmDivergence, setConfirmDivergence] = useState(false);

  useEffect(() => {
    if (open) {
      setValues(initialValues(order));
      setErrors({});
      setError(null);
      setConfirmOpen(false);
      setConfirmDivergence(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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

  const updateField = (field: keyof CloseValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const revisionContext = {
    standardPortion: order.revision.standardPortion,
    portionUnit: order.revision.portionUnit,
    yieldUnit: order.revision.yieldUnit,
  };

  const weightPreview = parseDecimal(values.actualWeight);
  const portionsPreview = parseDecimal(values.actualPortions);
  let leftoverPreview: number | null = null;
  let leftoverError: string | null = null;
  if (
    weightPreview !== undefined &&
    weightPreview > 0 &&
    portionsPreview !== undefined &&
    Number.isInteger(portionsPreview) &&
    portionsPreview >= 0
  ) {
    try {
      leftoverPreview =
        order.revision.standardPortion === null
          ? null
          : calculatedLeftover(
              weightPreview,
              portionsPreview,
              order.revision.standardPortion,
              order.revision.portionUnit,
              order.revision.yieldUnit,
            );
      if (order.revision.standardPortion === null) {
        leftoverError = 'Porção padrão da revisão deve ser maior que zero';
      }
    } catch (err) {
      leftoverError = err instanceof Error ? err.message : 'Sobra inválida';
    }
  }

  const handleReview = () => {
    setError(null);
    if (preview.isLoading || preview.isError || blockedByZeroConsumption) return;
    const nextErrors = validateClose(values, revisionContext);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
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
        ...buildCloseInput(values, confirmDivergence),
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Fechar lote</DialogTitle>
            <DialogDescription>
              Informe o resultado do lote {order.code}.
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
                O custo por kg/porção final é calculado ao fechar.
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
          ) : null}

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
                  onChange={(e) => {
                    setConfirmDivergence(e.target.checked);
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              id="close-weight"
              label="Peso real"
              inputMode="decimal"
              value={values.actualWeight}
              onChange={(v) => updateField('actualWeight', v)}
              error={errors.actualWeight}
            />
            <Field
              id="close-portions"
              label="Porções reais"
              inputMode="numeric"
              value={values.actualPortions}
              onChange={(v) => updateField('actualPortions', v)}
              error={errors.actualPortions}
            />
            <Field
              id="close-rejected"
              label="Porções rejeitadas"
              inputMode="numeric"
              value={values.rejectedPortions}
              onChange={(v) => updateField('rejectedPortions', v)}
              error={errors.rejectedPortions}
            />
            <Field
              id="close-leftover"
              label="Sobra calculada"
              value={
                leftoverPreview === null
                  ? ''
                  : formatQuantity(
                      leftoverPreview,
                      order.revision.yieldUnit,
                    )
              }
              onChange={() => undefined}
              error={leftoverError ?? errors.leftover}
              readOnly
            />
            <Field
              id="close-leftover-destination"
              label="Destino da sobra"
              value={values.leftoverDestination}
              onChange={(v) => updateField('leftoverDestination', v)}
            />
            <Field
              id="close-packaging"
              label="Custo de embalagem"
              inputMode="decimal"
              value={values.packagingCost}
              onChange={(v) => updateField('packagingCost', v)}
              error={errors.packagingCost}
            />
            <Field
              id="close-other-costs"
              label="Outros custos"
              inputMode="decimal"
              value={values.otherCosts}
              onChange={(v) => updateField('otherCosts', v)}
              error={errors.otherCosts}
            />
          </div>

          <Field
            id="close-notes"
            label="Observações"
            value={values.notes}
            onChange={(v) => updateField('notes', v)}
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
