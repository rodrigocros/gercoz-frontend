'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  useReceivePurchaseOrder,
  type PurchaseOrderDetail,
} from '@/hooks/use-purchase-orders';
import { allocateInvoicePreview } from '@/lib/invoice-allocation';
import {
  emptyTaxDetailDraft,
  hasDetailedOutsideTax,
  outsideTaxesFromDetails,
  taxDetailDraftToInput,
  type TaxDetailDraft,
} from '@/lib/invoice-tax';
import { extractApiError, extractFieldErrors } from '@/lib/api-error';
import { todayLocalISO } from '@/lib/date-input';
import { formatBRL, parseDecimal } from '@/lib/number';
import PurchaseTaxDetail from '@/components/purchase-tax-detail';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';

interface ReceiveDialogProps {
  order: PurchaseOrderDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface DraftReceiptRow {
  rowKey: string;
  orderItemId: string;
  name: string;
  unit: string;
  quantity: string;
  unitPrice: string;
  lot: string;
  expiryDate: string;
  taxDetail: TaxDetailDraft;
}

interface ReceiptResult {
  invoice: { invoiceNumber?: string | null };
  order: PurchaseOrderDetail;
}

interface RowErrors {
  quantity?: string;
  unitPrice?: string;
}

const buildRows = (order: PurchaseOrderDetail): DraftReceiptRow[] =>
  order.items
    .filter((item) => item.pendingQuantity > 0)
    .map((item) => ({
      rowKey: item.id,
      orderItemId: item.id,
      name: item.ingredientName,
      unit: item.unit,
      quantity: String(item.pendingQuantity),
      unitPrice:
        item.estimatedUnitPrice != null ? String(item.estimatedUnitPrice) : '',
      lot: '',
      expiryDate: '',
      taxDetail: emptyTaxDetailDraft(),
    }));

const optionalNumber = (value: string): number | undefined => {
  if (!value.trim()) return undefined;
  return parseDecimal(value);
};

export default function ReceiveDialog({
  order,
  open,
  onOpenChange,
}: ReceiveDialogProps) {
  const receive = useReceivePurchaseOrder();

  const [rows, setRows] = useState<DraftReceiptRow[]>(() =>
    buildRows(order),
  );
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [purchasedAt, setPurchasedAt] = useState(() => todayLocalISO());
  const [accessKey, setAccessKey] = useState('');
  const [freight, setFreight] = useState('');
  const [taxes, setTaxes] = useState('');
  const [discount, setDiscount] = useState('');
  const [notes, setNotes] = useState('');
  const [totalValue, setTotalValue] = useState('');
  const [totalTouched, setTotalTouched] = useState(false);
  const [rowErrors, setRowErrors] = useState<Record<string, RowErrors>>({});
  const [totalError, setTotalError] = useState<string | undefined>();
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ReceiptResult | null>(null);

  const reset = () => {
    setRows(buildRows(order));
    setInvoiceNumber('');
    setPurchasedAt(todayLocalISO());
    setAccessKey('');
    setFreight('');
    setTaxes('');
    setDiscount('');
    setNotes('');
    setTotalValue('');
    setTotalTouched(false);
    setRowErrors({});
    setTotalError(undefined);
    setApiError(null);
    setSubmitting(false);
    setResult(null);
  };

  useEffect(() => {
    if (open) {
      setRows(buildRows(order));
      setInvoiceNumber('');
      setPurchasedAt(todayLocalISO());
      setAccessKey('');
      setFreight('');
      setTaxes('');
      setDiscount('');
      setNotes('');
      setTotalValue('');
      setTotalTouched(false);
      setRowErrors({});
      setTotalError(undefined);
      setApiError(null);
      setSubmitting(false);
      setResult(null);
    } else {
      setResult(null);
      setApiError(null);
      setTotalError(undefined);
      setRowErrors({});
      setTotalTouched(false);
    }
    // Reinitializes only when the dialog opens or another order is loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, order.id]);

  const updateRow = (rowKey: string, patch: Partial<DraftReceiptRow>) => {
    setRows((current) =>
      current.map((row) =>
        row.rowKey === rowKey ? { ...row, ...patch } : row,
      ),
    );
  };

  const updateTaxDetail = (rowKey: string, taxDetail: TaxDetailDraft) => {
    updateRow(rowKey, { taxDetail });
  };

  const hasDetailedOutside = hasDetailedOutsideTax(
    rows.map((row) => row.taxDetail),
  );
  const detailedOutsideTotal = outsideTaxesFromDetails(
    rows.map((row) => row.taxDetail),
  );
  const simpleTaxes = parseDecimal(taxes) ?? 0;
  const effectiveOutside = hasDetailedOutside
    ? detailedOutsideTotal
    : simpleTaxes;

  const preview = useMemo(() => {
    const items = rows.map((row) => ({
      quantity: parseDecimal(row.quantity),
      unitPrice: parseDecimal(row.unitPrice),
    }));
    if (
      items.length === 0 ||
      !items.every(
        (item) =>
          item.quantity !== undefined &&
          item.quantity > 0 &&
          item.unitPrice !== undefined &&
          item.unitPrice > 0,
      )
    ) {
      return null;
    }
    return allocateInvoicePreview(
      items.map((item) => ({
        quantity: item.quantity as number,
        unitPrice: item.unitPrice as number,
      })),
      {
        freight: parseDecimal(freight),
        discount: parseDecimal(discount),
        taxes: effectiveOutside,
      },
    );
  }, [rows, freight, discount, effectiveOutside]);

  useEffect(() => {
    if (!totalTouched) {
      setTotalValue(preview ? preview.totalValue.toFixed(2) : '');
    }
  }, [preview, totalTouched]);

  const handleClose = () => {
    reset();
    onOpenChange(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setApiError(null);

    const nextRowErrors: Record<string, RowErrors> = {};
    for (const row of rows) {
      const errors: RowErrors = {};
      const quantity = parseDecimal(row.quantity);
      if (quantity === undefined || quantity <= 0) {
        errors.quantity = 'Quantidade deve ser maior que zero';
      }
      const unitPrice = parseDecimal(row.unitPrice);
      if (unitPrice === undefined || unitPrice <= 0) {
        errors.unitPrice = 'Valor unitário deve ser maior que zero';
      }
      if (Object.keys(errors).length > 0) nextRowErrors[row.rowKey] = errors;
    }
    setRowErrors(nextRowErrors);

    const parsedTotal = parseDecimal(totalValue);
    const nextTotalError =
      parsedTotal === undefined || parsedTotal <= 0
        ? 'Informe o total da nota'
        : undefined;
    setTotalError(nextTotalError);

    if (Object.keys(nextRowErrors).length > 0 || nextTotalError) return;

    const parsedFreight = optionalNumber(freight);
    const parsedDiscount = optionalNumber(discount);
    const parsedSimpleTaxes = optionalNumber(taxes);

    const payload = {
      ...(purchasedAt ? { purchasedAt } : {}),
      ...(invoiceNumber.trim() ? { invoiceNumber: invoiceNumber.trim() } : {}),
      ...(accessKey.trim() ? { accessKey: accessKey.trim() } : {}),
      ...(parsedFreight !== undefined ? { freight: parsedFreight } : {}),
      ...(parsedDiscount !== undefined ? { discount: parsedDiscount } : {}),
      ...(!hasDetailedOutside && parsedSimpleTaxes !== undefined
        ? { taxes: parsedSimpleTaxes }
        : {}),
      totalValue: parsedTotal as number,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      items: rows.map((row) => {
        const taxDetail = taxDetailDraftToInput(row.taxDetail);
        return {
          orderItemId: row.orderItemId,
          quantity: parseDecimal(row.quantity) as number,
          unitPrice: parseDecimal(row.unitPrice) as number,
          ...(row.lot.trim() ? { lot: row.lot.trim() } : {}),
          ...(row.expiryDate ? { expiryDate: row.expiryDate } : {}),
          ...(taxDetail ? { taxDetail } : {}),
        };
      }),
    };

    setSubmitting(true);
    try {
      const data = await receive.mutateAsync({ id: order.id, ...payload });
      setResult(data as ReceiptResult);
    } catch (error) {
      const fieldErrors = extractFieldErrors(error);
      const nextTotalMessage = fieldErrors.totalValue;
      if (nextTotalMessage) setTotalError(nextTotalMessage);
      const message = extractApiError(error);
      const otherFieldMessages = Object.entries(fieldErrors)
        .filter(([key]) => key !== 'totalValue')
        .map(([, value]) => value);
      const suppressed =
        otherFieldMessages.length === 0 && nextTotalMessage === message;
      if (!suppressed) {
        setApiError([message, ...otherFieldMessages.filter((m) => m !== message)].join(' '));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const busy = submitting || receive.isPending;
  const pendingItems = result
    ? result.order.items.filter((item) => item.pendingQuantity > 0)
    : [];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) handleClose();
        else onOpenChange(true);
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogTitle>Receber pedido #{order.number}</DialogTitle>

        {result ? (
          <div className="space-y-4">
            <h3 className="text-base font-semibold">Recebimento registrado</h3>
            <p className="text-sm">
              Nota {result.invoice.invoiceNumber ?? 'sem número'} criada e
              entrada no estoque registrada
            </p>
            {pendingItems.length > 0 ? (
              <div className="space-y-1">
                {pendingItems.map((item) => (
                  <p key={item.id} className="text-sm">
                    Pendente: {item.ingredientName} — {item.pendingQuantity}{' '}
                    {item.unit}
                  </p>
                ))}
              </div>
            ) : null}
            {result.order.hasDivergence ? (
              <p className="text-sm text-destructive">
                Há divergências registradas.
              </p>
            ) : null}
            <Button type="button" onClick={handleClose}>
              Fechar
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {apiError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
              >
                {apiError}
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="receipt-invoice-number">Número da nota</Label>
                <Input
                  id="receipt-invoice-number"
                  className="h-11"
                  value={invoiceNumber}
                  onChange={(event) => setInvoiceNumber(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="receipt-purchased-at">Data da compra</Label>
                <Input
                  id="receipt-purchased-at"
                  type="date"
                  className="h-11"
                  value={purchasedAt}
                  onChange={(event) => setPurchasedAt(event.target.value)}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="receipt-access-key">Chave de acesso</Label>
                <Input
                  id="receipt-access-key"
                  className="h-11"
                  value={accessKey}
                  onChange={(event) => setAccessKey(event.target.value)}
                />
              </div>
            </div>

            <div className="space-y-3">
              {rows.map((row, index) => {
                const number = index + 1;
                const errors = rowErrors[row.rowKey] ?? {};
                return (
                  <div
                    key={row.rowKey}
                    className="space-y-3 rounded-lg border border-border p-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold">
                        {row.name} ({row.unit})
                      </h3>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-1">
                        <Label htmlFor={`receipt-item-${number}-quantity`}>
                          Quantidade recebida {number}
                        </Label>
                        <Input
                          id={`receipt-item-${number}-quantity`}
                          className="h-11"
                          inputMode="decimal"
                          value={row.quantity}
                          aria-invalid={!!errors.quantity}
                          onChange={(event) =>
                            updateRow(row.rowKey, {
                              quantity: event.target.value,
                            })
                          }
                        />
                        {errors.quantity ? (
                          <p className="text-xs text-destructive">
                            {errors.quantity}
                          </p>
                        ) : null}
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`receipt-item-${number}-price`}>
                          Valor unitário {number}
                        </Label>
                        <Input
                          id={`receipt-item-${number}-price`}
                          className="h-11"
                          inputMode="decimal"
                          value={row.unitPrice}
                          aria-invalid={!!errors.unitPrice}
                          onChange={(event) =>
                            updateRow(row.rowKey, {
                              unitPrice: event.target.value,
                            })
                          }
                        />
                        {errors.unitPrice ? (
                          <p className="text-xs text-destructive">
                            {errors.unitPrice}
                          </p>
                        ) : null}
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`receipt-item-${number}-lot`}>
                          Lote {number}
                        </Label>
                        <Input
                          id={`receipt-item-${number}-lot`}
                          className="h-11"
                          value={row.lot}
                          onChange={(event) =>
                            updateRow(row.rowKey, { lot: event.target.value })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`receipt-item-${number}-expiry`}>
                          Validade {number}
                        </Label>
                        <Input
                          id={`receipt-item-${number}-expiry`}
                          type="date"
                          className="h-11"
                          value={row.expiryDate}
                          onChange={(event) =>
                            updateRow(row.rowKey, {
                              expiryDate: event.target.value,
                            })
                          }
                        />
                      </div>
                    </div>

                    <PurchaseTaxDetail
                      idPrefix={`receipt-item-${index}`}
                      value={row.taxDetail}
                      onChange={(next) => updateTaxDetail(row.rowKey, next)}
                      disabledOutside={simpleTaxes > 0}
                    />
                  </div>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <Label htmlFor="receipt-freight">Frete</Label>
                <Input
                  id="receipt-freight"
                  className="h-11"
                  inputMode="decimal"
                  value={freight}
                  onChange={(event) => setFreight(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="receipt-taxes">Impostos por fora (R$)</Label>
                <Input
                  id="receipt-taxes"
                  className="h-11"
                  inputMode="decimal"
                  value={taxes}
                  disabled={hasDetailedOutside}
                  onChange={(event) => setTaxes(event.target.value)}
                />
                {hasDetailedOutside ? (
                  <p className="text-xs text-muted-foreground">
                    Preenchido pelo detalhamento fiscal dos itens
                  </p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="receipt-discount">Desconto</Label>
                <Input
                  id="receipt-discount"
                  className="h-11"
                  inputMode="decimal"
                  value={discount}
                  onChange={(event) => setDiscount(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="receipt-total-value">Total da nota *</Label>
                <Input
                  id="receipt-total-value"
                  aria-label="Total da nota"
                  className="h-11"
                  inputMode="decimal"
                  value={totalValue}
                  aria-invalid={!!totalError}
                  onChange={(event) => {
                    setTotalValue(event.target.value);
                    setTotalTouched(true);
                    setTotalError(undefined);
                  }}
                />
                {totalError ? (
                  <p className="text-xs text-destructive">{totalError}</p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="receipt-notes">Observações da nota</Label>
              <textarea
                id="receipt-notes"
                className="min-h-20 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>

            {preview ? (
              <div className="space-y-2 rounded-lg border border-border p-4">
                <h3 className="text-sm font-semibold">Prévia da composição</h3>
                <dl className="grid gap-3 text-sm sm:grid-cols-5">
                  <div>
                    <dt className="text-xs text-muted-foreground">Itens</dt>
                    <dd className="font-medium">
                      {formatBRL(preview.grossTotal)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Frete</dt>
                    <dd className="font-medium">
                      {formatBRL(parseDecimal(freight) ?? 0)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">
                      Impostos por fora
                    </dt>
                    <dd className="font-medium">
                      {formatBRL(effectiveOutside)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Desconto</dt>
                    <dd className="font-medium">
                      − {formatBRL(parseDecimal(discount) ?? 0)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">
                      Total da composição
                    </dt>
                    <dd className="font-semibold">
                      {formatBRL(preview.totalValue)}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : null}

            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancelar
              </Button>
              <Button type="submit" disabled={busy}>
                Confirmar recebimento
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
