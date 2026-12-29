'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  useCreatePurchaseOrder,
  usePurchaseOrderLookups,
  useUpdatePurchaseOrder,
  type PurchaseOrderDetail,
} from '@/hooks/use-purchase-orders';
import { HOMOLOGATION_LABELS } from '@/lib/supplier-homologation';
import { extractApiError } from '@/lib/api-error';
import { parseDecimal } from '@/lib/number';
import SearchableSelect, {
  type SearchableSelectOption,
} from '@/components/searchable-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface PurchaseOrderFormProps {
  order?: PurchaseOrderDetail;
}

interface DraftRow {
  rowKey: number;
  ingredientId: string;
  quantity: string;
  estimatedUnitPrice: string;
}

interface RowErrors {
  ingredientId?: string;
  quantity?: string;
  estimatedUnitPrice?: string;
}

let rowSequence = 0;
const nextRowKey = () => {
  rowSequence += 1;
  return rowSequence;
};

const blankRow = (): DraftRow => ({
  rowKey: nextRowKey(),
  ingredientId: '',
  quantity: '',
  estimatedUnitPrice: '',
});

const FieldError = ({ message }: { message?: string }) =>
  message ? (
    <p className="text-xs text-destructive" role="alert">
      {message}
    </p>
  ) : null;

export default function PurchaseOrderForm({ order }: PurchaseOrderFormProps) {
  const router = useRouter();
  const { data: lookups } = usePurchaseOrderLookups();
  const create = useCreatePurchaseOrder();
  const update = useUpdatePurchaseOrder();

  const [supplierId, setSupplierId] = useState(order?.supplier.id ?? '');
  const [expectedDeliveryAt, setExpectedDeliveryAt] = useState(
    order?.expectedDeliveryAt ? order.expectedDeliveryAt.slice(0, 10) : '',
  );
  const [notes, setNotes] = useState(order?.notes ?? '');
  const [items, setItems] = useState<DraftRow[]>(() =>
    order && order.items.length > 0
      ? order.items.map((item) => ({
          rowKey: nextRowKey(),
          ingredientId: item.ingredientId,
          quantity: String(item.quantity),
          estimatedUnitPrice:
            item.estimatedUnitPrice != null
              ? String(item.estimatedUnitPrice)
              : '',
        }))
      : [blankRow()],
  );
  const [supplierError, setSupplierError] = useState<string | undefined>();
  const [rowErrors, setRowErrors] = useState<Record<number, RowErrors>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const supplierOptions: SearchableSelectOption[] = (
    lookups?.suppliers ?? []
  ).map((supplier) => ({
    value: supplier.id,
    label: supplier.name,
    description:
      supplier.homologationStatus !== 'APPROVED'
        ? `Fornecedor não homologado — ${
            HOMOLOGATION_LABELS[supplier.homologationStatus]
          }`
        : undefined,
    disabled: supplier.homologationStatus !== 'APPROVED',
  }));

  const ingredientOptions: SearchableSelectOption[] = (
    lookups?.ingredients ?? []
  ).map((ingredient) => ({
    value: ingredient.id,
    label: `${ingredient.name} (${ingredient.unit})`,
    description: ingredient.category ?? undefined,
  }));

  const updateRow = (rowKey: number, patch: Partial<DraftRow>) => {
    setItems((current) =>
      current.map((row) =>
        row.rowKey === rowKey ? { ...row, ...patch } : row,
      ),
    );
  };

  const addRow = () => setItems((current) => [...current, blankRow()]);

  const removeRow = (rowKey: number) => {
    setItems((current) => current.filter((row) => row.rowKey !== rowKey));
    setRowErrors((current) => {
      const next = { ...current };
      delete next[rowKey];
      return next;
    });
  };

  const validate = () => {
    let valid = true;
    const nextSupplierError = supplierId ? undefined : 'Selecione um fornecedor';
    if (nextSupplierError) valid = false;
    setSupplierError(nextSupplierError);

    const nextRowErrors: Record<number, RowErrors> = {};
    for (const row of items) {
      const errors: RowErrors = {};
      if (!row.ingredientId) {
        errors.ingredientId = 'Selecione um insumo';
        valid = false;
      }
      const quantity = parseDecimal(row.quantity);
      if (quantity === undefined || quantity <= 0) {
        errors.quantity = 'Quantidade deve ser maior que zero';
        valid = false;
      }
      const priceText = row.estimatedUnitPrice.trim();
      if (priceText) {
        const price = parseDecimal(priceText);
        if (price === undefined) {
          errors.estimatedUnitPrice = 'Informe um preço estimado válido';
          valid = false;
        } else if (price < 0) {
          errors.estimatedUnitPrice = 'Preço estimado não pode ser negativo';
          valid = false;
        }
      }
      if (Object.keys(errors).length > 0) nextRowErrors[row.rowKey] = errors;
    }
    setRowErrors(nextRowErrors);
    return valid;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setApiError(null);
    if (!validate()) return;

    const payloadItems = items.map((row) => {
      const priceText = row.estimatedUnitPrice.trim();
      const estimatedUnitPrice = priceText
        ? parseDecimal(priceText)
        : undefined;
      return {
        ingredientId: row.ingredientId,
        quantity: parseDecimal(row.quantity) as number,
        ...(estimatedUnitPrice !== undefined ? { estimatedUnitPrice } : {}),
      };
    });

    const payload = {
      supplierId,
      ...(expectedDeliveryAt ? { expectedDeliveryAt } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      items: payloadItems,
    };

    setSubmitting(true);
    try {
      if (order) {
        await update.mutateAsync({ id: order.id, ...payload });
        router.push(`/pedidos-compra/${order.id}`);
      } else {
        const data = await create.mutateAsync(payload);
        router.push(`/pedidos-compra/${data.id}`);
      }
    } catch (error) {
      setApiError(extractApiError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const pending = submitting || create.isPending || update.isPending;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {apiError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {apiError}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="purchase-order-supplier">Fornecedor *</Label>
          <SearchableSelect
            id="purchase-order-supplier"
            ariaLabel="Fornecedor"
            value={supplierId || null}
            onChange={(value) => {
              setSupplierId(value);
              setSupplierError(undefined);
            }}
            options={supplierOptions}
            placeholder="Selecione o fornecedor"
            invalid={!!supplierError}
          />
          <FieldError message={supplierError} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="purchase-order-expected-delivery">
            Previsão de entrega
          </Label>
          <Input
            id="purchase-order-expected-delivery"
            type="date"
            className="h-11"
            value={expectedDeliveryAt}
            onChange={(event) => setExpectedDeliveryAt(event.target.value)}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="purchase-order-notes">Observações</Label>
        <textarea
          id="purchase-order-notes"
          className="min-h-20 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Itens</h2>
          <Button type="button" variant="outline" onClick={addRow}>
            Adicionar item
          </Button>
        </div>

        {items.map((row, index) => {
          const number = index + 1;
          const errors = rowErrors[row.rowKey] ?? {};
          const selectedIngredient = lookups?.ingredients.find(
            (ingredient) => ingredient.id === row.ingredientId,
          );
          return (
            <div
              key={row.rowKey}
              className="space-y-3 rounded-lg border border-border p-4"
            >
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1 lg:col-span-2">
                  <Label htmlFor={`purchase-order-item-${number}-ingredient`}>
                    Insumo {number} *
                  </Label>
                  <SearchableSelect
                    id={`purchase-order-item-${number}-ingredient`}
                    ariaLabel={`Insumo ${number}`}
                    value={row.ingredientId || null}
                    onChange={(value) => {
                      updateRow(row.rowKey, { ingredientId: value });
                      setRowErrors((current) => ({
                        ...current,
                        [row.rowKey]: {
                          ...current[row.rowKey],
                          ingredientId: undefined,
                        },
                      }));
                    }}
                    options={ingredientOptions}
                    placeholder="Selecione o insumo"
                    invalid={!!errors.ingredientId}
                  />
                  {selectedIngredient ? (
                    <p className="text-xs text-muted-foreground">
                      Unidade: {selectedIngredient.unit}
                    </p>
                  ) : null}
                  <FieldError message={errors.ingredientId} />
                </div>

                <div className="space-y-1">
                  <Label htmlFor={`purchase-order-item-${number}-quantity`}>
                    Quantidade
                  </Label>
                  <Input
                    id={`purchase-order-item-${number}-quantity`}
                    aria-label={`Quantidade do item ${number}`}
                    className="h-11"
                    inputMode="decimal"
                    value={row.quantity}
                    aria-invalid={!!errors.quantity}
                    onChange={(event) =>
                      updateRow(row.rowKey, { quantity: event.target.value })
                    }
                  />
                  <FieldError message={errors.quantity} />
                </div>

                <div className="space-y-1">
                  <Label htmlFor={`purchase-order-item-${number}-price`}>
                    Preço estimado
                  </Label>
                  <Input
                    id={`purchase-order-item-${number}-price`}
                    aria-label={`Preço estimado do item ${number}`}
                    className="h-11"
                    inputMode="decimal"
                    value={row.estimatedUnitPrice}
                    aria-invalid={!!errors.estimatedUnitPrice}
                    onChange={(event) =>
                      updateRow(row.rowKey, {
                        estimatedUnitPrice: event.target.value,
                      })
                    }
                  />
                  <FieldError message={errors.estimatedUnitPrice} />
                </div>
              </div>

              {items.length > 1 ? (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => removeRow(row.rowKey)}
                >
                  Remover item {number}
                </Button>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end gap-3">
        <Button type="submit" disabled={pending}>
          {order ? 'Salvar alterações' : 'Solicitar pedido'}
        </Button>
      </div>
    </form>
  );
}
