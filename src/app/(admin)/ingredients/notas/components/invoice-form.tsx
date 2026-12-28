'use client';

import { useEffect, useMemo, useState } from 'react';
import { useIngredients } from '@/hooks/use-ingredients';
import type { Ingredient } from '@/hooks/use-ingredients';
import { useSuppliers } from '@/hooks/use-suppliers';
import type { Supplier } from '@/hooks/use-suppliers';
import { useCreatePurchaseInvoice } from '@/hooks/use-purchase-invoices';
import type {
  CreatePurchaseInvoiceInput,
  PurchaseInvoiceItemInput,
} from '@/hooks/use-purchase-invoices';
import { allocateInvoicePreview } from '@/lib/invoice-allocation';
import {
  emptyTaxDetailDraft,
  hasDetailedOutsideTax,
  outsideTaxesFromDetails,
  taxDetailDraftToInput,
  type TaxDetailDraft,
} from '@/lib/invoice-tax';
import { extractApiError, extractFieldErrors } from '@/lib/api-error';
import { formatBRL, formatQuantity, parseDecimal } from '@/lib/number';
import type { Unit } from '@/types/technical-sheet';
import { todayLocalISO } from '@/lib/date-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import SearchableSelect from '@/components/searchable-select';
import PurchaseTaxDetail from '@/components/purchase-tax-detail';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface DraftItemRow {
  rowKey: string;
  ingredientId: string;
  quantity: string;
  unitPrice: string;
  lot: string;
  expiryDate: string;
  notes: string;
  taxDetail: TaxDetailDraft;
}

let rowSequence = 0;
const newRowKey = () => {
  rowSequence += 1;
  return `invoice-row-${rowSequence}`;
};

const blankRow = (): DraftItemRow => ({
  rowKey: newRowKey(),
  ingredientId: '',
  quantity: '',
  unitPrice: '',
  lot: '',
  expiryDate: '',
  notes: '',
  taxDetail: emptyTaxDetailDraft(),
});

interface InvoiceFormProps {
  onSuccess?: () => void;
}

function FieldError({
  id,
  message,
}: {
  id?: string;
  message?: string;
}) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs text-destructive">
      {message}
    </p>
  );
}

export default function InvoiceForm({ onSuccess }: InvoiceFormProps) {
  const { data: ingredientsData } = useIngredients();
  const { data: suppliersData } = useSuppliers();
  const ingredients = (ingredientsData ?? []) as Ingredient[];
  const suppliers = (suppliersData ?? []) as Supplier[];
  const createInvoice = useCreatePurchaseInvoice();

  const [supplierId, setSupplierId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [accessKey, setAccessKey] = useState('');
  const [purchasedAt, setPurchasedAt] = useState(todayLocalISO());
  const [freight, setFreight] = useState('');
  const [discount, setDiscount] = useState('');
  const [taxes, setTaxes] = useState('');
  const [notes, setNotes] = useState('');
  const [totalValue, setTotalValue] = useState('');
  const [totalTouched, setTotalTouched] = useState(false);
  const [items, setItems] = useState<DraftItemRow[]>([blankRow()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const ingredientOptions = ingredients.map((ingredient) => ({
    label: `${ingredient.name} (${ingredient.unit})`,
    value: ingredient.id,
  }));
  const supplierOptions = suppliers.map((supplier) => ({
    label: supplier.name,
    value: supplier.id,
  }));

  const updateItem = (
    index: number,
    field: keyof Omit<DraftItemRow, 'rowKey' | 'taxDetail'>,
    value: string,
  ) => {
    setItems((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value } : row,
      ),
    );
    setErrors((current) => {
      const next = { ...current };
      delete next[`items.${index}.${field}`];
      delete next.items;
      return next;
    });
  };

  const updateItemTaxDetail = (index: number, taxDetail: TaxDetailDraft) => {
    setItems((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, taxDetail } : row,
      ),
    );
  };

  const addItem = () => {
    setItems((current) => [...current, blankRow()]);
    setErrors((current) => {
      const next = { ...current };
      delete next.items;
      return next;
    });
  };

  const removeItem = (index: number) => {
    setItems((current) => current.filter((_, i) => i !== index));
  };

  const parsedItems = useMemo(
    () =>
      items.map((row) => ({
        ingredientId: row.ingredientId,
        quantity: parseDecimal(row.quantity),
        unitPrice: parseDecimal(row.unitPrice),
      })),
    [items],
  );

  const taxDetails = useMemo(
    () => items.map((row) => row.taxDetail),
    [items],
  );
  const hasDetailedOutside = hasDetailedOutsideTax(taxDetails);
  const effectiveOutside = hasDetailedOutside
    ? outsideTaxesFromDetails(taxDetails)
    : (parseDecimal(taxes) ?? 0);

  const preview = useMemo(() => {
    const valid = parsedItems.every(
      (item) =>
        item.quantity !== undefined &&
        item.quantity > 0 &&
        item.unitPrice !== undefined &&
        item.unitPrice > 0,
    );
    if (!valid) return null;
    return allocateInvoicePreview(
      parsedItems.map((item) => ({
        quantity: item.quantity as number,
        unitPrice: item.unitPrice as number,
      })),
      {
        freight: parseDecimal(freight),
        discount: parseDecimal(discount),
        taxes: effectiveOutside,
      },
    );
  }, [parsedItems, freight, discount, effectiveOutside]);

  useEffect(() => {
    if (!totalTouched) {
      setTotalValue(preview ? preview.totalValue.toFixed(2) : '');
    }
  }, [preview, totalTouched]);

  const validate = (): Record<string, string> => {
    const next: Record<string, string> = {};
    if (!supplierId) next.supplierId = 'Selecione um fornecedor';
    if (!items.length) next.items = 'Informe ao menos um item na nota';

    const seen = new Set<string>();
    items.forEach((row, index) => {
      if (!row.ingredientId) {
        next[`items.${index}.ingredientId`] = 'Selecione um insumo';
      } else if (seen.has(row.ingredientId)) {
        next[`items.${index}.ingredientId`] =
          'Um insumo não pode aparecer mais de uma vez na mesma nota';
      }
      seen.add(row.ingredientId);

      const quantity = parseDecimal(row.quantity);
      if (quantity === undefined || quantity <= 0) {
        next[`items.${index}.quantity`] = 'Quantidade deve ser maior que zero';
      }

      const unitPrice = parseDecimal(row.unitPrice);
      if (unitPrice === undefined || unitPrice <= 0) {
        next[`items.${index}.unitPrice`] = 'Valor unitário deve ser maior que zero';
      }
    });

    const adjustments: [string, string, string][] = [
      ['freight', freight, 'Frete'],
      ['discount', discount, 'Desconto'],
      ['taxes', taxes, 'Impostos por fora'],
    ];
    for (const [field, raw, label] of adjustments) {
      if (!raw.trim()) continue;
      const value = parseDecimal(raw);
      if (value === undefined) {
        next[field] = `${label} deve ser um número`;
      } else if (value < 0) {
        next[field] = `${label} não pode ser negativo`;
      }
    }

    if (!Object.keys(next).length) {
      const allocation = allocateInvoicePreview(
        parsedItems.map((item) => ({
          quantity: item.quantity as number,
          unitPrice: item.unitPrice as number,
        })),
        {
          freight: parseDecimal(freight),
          discount: parseDecimal(discount),
          taxes: parseDecimal(taxes),
        },
      );
      if (!allocation) {
        next.items =
          'O desconto não pode tornar o total da nota menor ou igual a zero';
      }
    }

    const parsedTotal = parseDecimal(totalValue);
    if (parsedTotal === undefined || parsedTotal <= 0) {
      next.totalValue = 'Informe o total da nota';
    }

    return next;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setApiError(null);
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: CreatePurchaseInvoiceInput = {
      supplierId,
      items: items.map((row): PurchaseInvoiceItemInput => {
        const item: PurchaseInvoiceItemInput = {
          ingredientId: row.ingredientId,
          quantity: parseDecimal(row.quantity) as number,
          unitPrice: parseDecimal(row.unitPrice) as number,
        };
        if (row.lot.trim()) item.lot = row.lot.trim();
        if (row.expiryDate) item.expiryDate = row.expiryDate;
        if (row.notes.trim()) item.notes = row.notes.trim();
        const taxDetail = taxDetailDraftToInput(row.taxDetail);
        if (taxDetail) item.taxDetail = taxDetail;
        return item;
      }),
      totalValue: parseDecimal(totalValue) as number,
    };
    if (invoiceNumber.trim()) payload.invoiceNumber = invoiceNumber.trim();
    if (accessKey.trim()) payload.accessKey = accessKey.trim();
    if (purchasedAt) payload.purchasedAt = purchasedAt;
    const freightValue = parseDecimal(freight);
    if (freightValue !== undefined) payload.freight = freightValue;
    const discountValue = parseDecimal(discount);
    if (discountValue !== undefined) payload.discount = discountValue;
    const taxesValue = parseDecimal(taxes);
    if (taxesValue !== undefined) payload.taxes = taxesValue;
    if (notes.trim()) payload.notes = notes.trim();

    setSaving(true);
    try {
      await createInvoice.mutateAsync(payload);
      setSupplierId('');
      setInvoiceNumber('');
      setAccessKey('');
      setPurchasedAt(todayLocalISO());
      setFreight('');
      setDiscount('');
      setTaxes('');
      setNotes('');
      setTotalValue('');
      setTotalTouched(false);
      setItems([blankRow()]);
      setErrors({});
      onSuccess?.();
    } catch (error) {
      const fieldErrors = extractFieldErrors(error);
      setErrors((current) => ({ ...current, ...fieldErrors }));
      const message = extractApiError(error);
      setApiError(
        Object.values(fieldErrors).includes(message) ? null : message,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="invoice-supplier">Fornecedor *</Label>
          <Select
            items={supplierOptions}
            value={supplierId || null}
            onValueChange={(value) => {
              setSupplierId((value as string) ?? '');
              setErrors((current) => {
                const next = { ...current };
                delete next.supplierId;
                return next;
              });
            }}
          >
            <SelectTrigger
              id="invoice-supplier"
              className="h-11 w-full"
              aria-label="Fornecedor"
              aria-invalid={!!errors.supplierId}
            >
              <SelectValue placeholder="Selecione o fornecedor" />
            </SelectTrigger>
            <SelectContent>
              {supplierOptions.map((supplier) => (
                <SelectItem key={supplier.value} value={supplier.value}>
                  {supplier.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError
            id="invoice-supplier-error"
            message={errors.supplierId}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="invoice-number">Número da nota</Label>
          <Input
            id="invoice-number"
            className="h-11"
            value={invoiceNumber}
            onChange={(event) => setInvoiceNumber(event.target.value)}
          />
          <FieldError message={errors.invoiceNumber} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="invoice-purchased-at">Data da compra</Label>
          <Input
            id="invoice-purchased-at"
            type="date"
            className="h-11"
            value={purchasedAt}
            onChange={(event) => setPurchasedAt(event.target.value)}
          />
          <FieldError message={errors.purchasedAt} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="invoice-access-key">Chave de acesso</Label>
          <Input
            id="invoice-access-key"
            className="h-11"
            value={accessKey}
            onChange={(event) => setAccessKey(event.target.value)}
          />
          <FieldError message={errors.accessKey} />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Itens da nota *</h3>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={addItem}
          >
            Adicionar item
          </Button>
        </div>
        <FieldError message={errors.items} />

        <div className="space-y-3">
          {items.map((row, index) => {
            const rowNumber = index + 1;
            const rowPreview = preview?.items?.[index] ?? null;
            const ingredient = ingredients.find(
              (item) => item.id === row.ingredientId,
            );
            return (
              <div
                key={row.rowKey}
                className="space-y-3 rounded-lg border border-border p-3"
              >
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-2">
                    <Label htmlFor={`invoice-item-ingredient-${index}`}>
                      Insumo {rowNumber} *
                    </Label>
                    <SearchableSelect
                      id={`invoice-item-ingredient-${index}`}
                      ariaLabel={`Insumo ${rowNumber}`}
                      value={row.ingredientId || null}
                      options={ingredientOptions}
                      placeholder="Selecione o insumo"
                      searchPlaceholder="Buscar insumo..."
                      emptyMessage="Nenhum insumo encontrado."
                      invalid={!!errors[`items.${index}.ingredientId`]}
                      onChange={(value) =>
                        updateItem(index, 'ingredientId', value)
                      }
                    />
                    <FieldError
                      message={errors[`items.${index}.ingredientId`]}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`invoice-item-quantity-${index}`}>
                      Quantidade {rowNumber} *
                    </Label>
                    <Input
                      id={`invoice-item-quantity-${index}`}
                      className="h-11"
                      inputMode="decimal"
                      value={row.quantity}
                      aria-invalid={!!errors[`items.${index}.quantity`]}
                      onChange={(event) =>
                        updateItem(index, 'quantity', event.target.value)
                      }
                    />
                    {ingredient ? (
                      <p className="text-xs text-muted-foreground">
                        Unidade do insumo: {ingredient.unit}
                      </p>
                    ) : null}
                    <FieldError message={errors[`items.${index}.quantity`]} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`invoice-item-unit-price-${index}`}>
                      Valor unitário {rowNumber} *
                    </Label>
                    <Input
                      id={`invoice-item-unit-price-${index}`}
                      className="h-11"
                      inputMode="decimal"
                      value={row.unitPrice}
                      aria-invalid={!!errors[`items.${index}.unitPrice`]}
                      onChange={(event) =>
                        updateItem(index, 'unitPrice', event.target.value)
                      }
                    />
                    {ingredient ? (
                      <p className="text-xs text-muted-foreground">
                        Por {ingredient.unit}
                      </p>
                    ) : null}
                    <FieldError message={errors[`items.${index}.unitPrice`]} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`invoice-item-lot-${index}`}>
                      Lote {rowNumber}
                    </Label>
                    <Input
                      id={`invoice-item-lot-${index}`}
                      className="h-11"
                      value={row.lot}
                      onChange={(event) =>
                        updateItem(index, 'lot', event.target.value)
                      }
                    />
                    <FieldError message={errors[`items.${index}.lot`]} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`invoice-item-expiry-${index}`}>
                      Validade {rowNumber}
                    </Label>
                    <Input
                      id={`invoice-item-expiry-${index}`}
                      type="date"
                      className="h-11"
                      value={row.expiryDate}
                      onChange={(event) =>
                        updateItem(index, 'expiryDate', event.target.value)
                      }
                    />
                    <FieldError message={errors[`items.${index}.expiryDate`]} />
                  </div>

                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor={`invoice-item-notes-${index}`}>
                      Observação do item {rowNumber}
                    </Label>
                    <Input
                      id={`invoice-item-notes-${index}`}
                      className="h-11"
                      value={row.notes}
                      onChange={(event) =>
                        updateItem(index, 'notes', event.target.value)
                      }
                    />
                  </div>

                  {items.length > 1 ? (
                    <div className="flex items-end">
                      <Button
                        type="button"
                        variant="destructive"
                        className="h-11"
                        onClick={() => removeItem(index)}
                      >
                        Remover item {rowNumber}
                      </Button>
                    </div>
                  ) : null}
                </div>

                <PurchaseTaxDetail
                  idPrefix={`invoice-item-${index}`}
                  value={row.taxDetail}
                  onChange={(next) => updateItemTaxDetail(index, next)}
                  disabledOutside={(parseDecimal(taxes) ?? 0) > 0}
                />

                {rowPreview ? (
                  <p className="text-xs text-muted-foreground">
                    Bruto {formatBRL(rowPreview.grossValue)} · Rateio{' '}
                    {formatBRL(rowPreview.allocatedAdjustment)} · Custo real{' '}
                    {formatBRL(rowPreview.landedTotal)} (
                    {formatBRL(rowPreview.landedUnitPrice)}/
                    {ingredient?.unit ?? 'un'})
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="invoice-freight">Frete</Label>
          <Input
            id="invoice-freight"
            className="h-11"
            inputMode="decimal"
            value={freight}
            aria-invalid={!!errors.freight}
            onChange={(event) => setFreight(event.target.value)}
          />
          <FieldError message={errors.freight} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="invoice-taxes">Impostos por fora (R$)</Label>
          <Input
            id="invoice-taxes"
            className="h-11"
            inputMode="decimal"
            value={taxes}
            disabled={hasDetailedOutside}
            aria-invalid={!!errors.taxes}
            onChange={(event) => setTaxes(event.target.value)}
          />
          {hasDetailedOutside ? (
            <p className="text-xs text-muted-foreground">
              Preenchido pelo detalhamento fiscal dos itens
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            ICMS, PIS e COFINS já estão no preço do item; informe aqui só o que
            soma por fora, como IPI/ST — ou detalhe por item.
          </p>
          <FieldError message={errors.taxes} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="invoice-discount">Desconto</Label>
          <Input
            id="invoice-discount"
            className="h-11"
            inputMode="decimal"
            value={discount}
            aria-invalid={!!errors.discount}
            onChange={(event) => setDiscount(event.target.value)}
          />
          <FieldError message={errors.discount} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="invoice-total-value">Total da nota *</Label>
          <Input
            id="invoice-total-value"
            aria-label="Total da nota"
            className="h-11"
            inputMode="decimal"
            value={totalValue}
            aria-invalid={!!errors.totalValue}
            onChange={(event) => {
              setTotalValue(event.target.value);
              setTotalTouched(true);
              setErrors((current) => {
                const next = { ...current };
                delete next.totalValue;
                return next;
              });
            }}
          />
          <FieldError message={errors.totalValue} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="invoice-notes">Observações da nota</Label>
        <Input
          id="invoice-notes"
          className="h-11"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>

      {preview ? (
        <section className="space-y-2 rounded-lg border border-border p-3">
          <h3 className="text-sm font-semibold">Prévia do rateio</h3>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Insumo</TableHead>
                  <TableHead>Quantidade</TableHead>
                  <TableHead>Valor bruto</TableHead>
                  <TableHead>Rateio</TableHead>
                  <TableHead>Custo real</TableHead>
                  <TableHead>Custo unitário</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.items.map((rowPreview, index) => {
                  const row = items[index];
                  const ingredient = ingredients.find(
                    (item) => item.id === row?.ingredientId,
                  );
                  return (
                    <TableRow key={items[index]?.rowKey ?? index}>
                      <TableCell>
                        {ingredient?.name ?? '—'}
                      </TableCell>
                      <TableCell>
                        {ingredient
                          ? formatQuantity(
                              rowPreview.quantity,
                              ingredient.unit as Unit,
                            )
                          : rowPreview.quantity}
                      </TableCell>
                      <TableCell>{formatBRL(rowPreview.grossValue)}</TableCell>
                      <TableCell>
                        {formatBRL(rowPreview.allocatedAdjustment)}
                      </TableCell>
                      <TableCell>{formatBRL(rowPreview.landedTotal)}</TableCell>
                      <TableCell>
                        {formatBRL(rowPreview.landedUnitPrice)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-5">
            <div>
              <dt className="text-xs text-muted-foreground">Itens</dt>
              <dd className="font-medium">{formatBRL(preview.grossTotal)}</dd>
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
              <dd className="font-medium">{formatBRL(effectiveOutside)}</dd>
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
              <dd className="font-semibold">{formatBRL(preview.totalValue)}</dd>
            </div>
          </dl>
        </section>
      ) : null}

      {apiError ? (
        <p role="alert" className="text-sm text-destructive">
          {apiError}
        </p>
      ) : null}

      <Button type="submit" className="h-11" disabled={saving}>
        {saving ? 'Salvando...' : 'Salvar nota'}
      </Button>
    </form>
  );
}
