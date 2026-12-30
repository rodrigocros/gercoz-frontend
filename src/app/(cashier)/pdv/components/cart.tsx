'use client';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatBRL, formatQuantity } from '@/lib/number';
import {
  formatQuantityInput,
  quantityStep,
  roundQuantity,
  SEM_SALDO_MESSAGE,
  validateSaleQuantity,
} from '@/lib/sale-quantity';
import type { Unit } from '@/types/technical-sheet';

export interface CartItem {
  itemId: string;
  name: string;
  unit: Unit;
  quantity: number;
  unitPrice: number;
  notes: string;
  availableStock: number;
}

interface Props {
  items: CartItem[];
  discount: number;
  error?: string | null;
  onQuantityChange: (itemId: string, quantity: number) => void;
  onNotesChange: (itemId: string, notes: string) => void;
  onRemove: (itemId: string) => void;
  onDiscountChange: (value: number) => void;
  onConfirm: () => void;
  isSubmitting: boolean;
}

export default function Cart({
  items,
  discount,
  error = null,
  onQuantityChange,
  onNotesChange,
  onRemove,
  onDiscountChange,
  onConfirm,
  isSubmitting,
}: Props) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({});
  const prevQuantities = useRef<Record<string, number>>({});

  // Sincroniza drafts/erros quando a quantidade muda por fora (ex.: botão do
  // cardápio) ou quando itens saem do carrinho, sem atrapalhar a digitação.
  useEffect(() => {
    const activeIds = new Set(items.map((item) => item.itemId));
    const prev = prevQuantities.current;
    const changedIds = new Set<string>();
    for (const item of items) {
      const prevQty = prev[item.itemId];
      if (prevQty === undefined || Math.abs(prevQty - item.quantity) > 1e-9) {
        changedIds.add(item.itemId);
      }
    }
    prevQuantities.current = Object.fromEntries(
      items.map((item) => [item.itemId, item.quantity]),
    );

    setDrafts((prevDrafts) => {
      let changed = false;
      const next = { ...prevDrafts };
      for (const id of Object.keys(next)) {
        if (!activeIds.has(id)) {
          delete next[id];
          changed = true;
        }
      }
      for (const item of items) {
        const hadDraft = prevDrafts[item.itemId] !== undefined;
        if (!hadDraft || changedIds.has(item.itemId)) {
          const formatted = formatQuantityInput(item.quantity);
          if (next[item.itemId] !== formatted) {
            next[item.itemId] = formatted;
            changed = true;
          }
        }
      }
      return changed ? next : prevDrafts;
    });

    setLineErrors((prevErrors) => {
      let changed = false;
      const next = { ...prevErrors };
      for (const id of Object.keys(next)) {
        if (!activeIds.has(id) || changedIds.has(id)) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : prevErrors;
    });
  }, [items]);

  const subtotal = items.reduce(
    (s, i) => s + i.unitPrice * i.quantity,
    0,
  );
  const total = Math.max(0, subtotal - discount);
  const hasLineErrors = items.some((item) => !!lineErrors[item.itemId]);

  const removeItem = (itemId: string) => {
    setDrafts((prev) => {
      if (!(itemId in prev)) return prev;
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    setLineErrors((prev) => {
      if (!(itemId in prev)) return prev;
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    onRemove(itemId);
  };

  const handleInputChange = (item: CartItem, value: string) => {
    setDrafts((prev) => ({ ...prev, [item.itemId]: value }));
    const { quantity, error: validationError } = validateSaleQuantity(
      value,
      item.unit,
      item.availableStock,
    );
    setLineErrors((prev) => {
      const next = { ...prev };
      if (validationError) next[item.itemId] = validationError;
      else delete next[item.itemId];
      return next;
    });
    if (quantity !== undefined) onQuantityChange(item.itemId, quantity);
  };

  const handleDelta = (item: CartItem, direction: 1 | -1) => {
    const next = roundQuantity(
      item.quantity + direction * quantityStep(item.unit),
    );
    if (next <= 0) {
      if (direction < 0) removeItem(item.itemId);
      return;
    }
    if (next > roundQuantity(item.availableStock)) {
      setLineErrors((prev) => ({
        ...prev,
        [item.itemId]: SEM_SALDO_MESSAGE,
      }));
      return;
    }
    setLineErrors((prev) => {
      const nextErrors = { ...prev };
      delete nextErrors[item.itemId];
      return nextErrors;
    });
    setDrafts((prev) => ({
      ...prev,
      [item.itemId]: formatQuantityInput(next),
    }));
    onQuantityChange(item.itemId, next);
  };

  return (
    <div className="flex flex-col md:h-full">
      <h2 className="text-lg font-semibold mb-3">Carrinho</h2>

      <div className="flex-1 space-y-3 md:overflow-y-auto">
        {items.length === 0 && (
          <p className="text-gray-400 text-sm text-center py-6">
            Nenhum item adicionado.
          </p>
        )}
        {items.map((item) => {
          const lineError = lineErrors[item.itemId];
          return (
            <div key={item.itemId} className="border rounded p-2 space-y-1">
              <div className="flex justify-between items-center">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {item.name}
                </span>
                <button
                  type="button"
                  aria-label={`Remover ${item.name}`}
                  onClick={() => removeItem(item.itemId)}
                  className="text-red-400 text-xs hover:text-red-600"
                >
                  remover
                </button>
              </div>
              <p className="text-[11px] text-gray-500">
                Saldo: {formatQuantity(item.availableStock, item.unit)}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 w-6 p-0"
                  aria-label={`Diminuir ${item.name}`}
                  onClick={() => handleDelta(item, -1)}
                >
                  −
                </Button>
                <Input
                  aria-label={`Quantidade de ${item.name}`}
                  inputMode="decimal"
                  value={drafts[item.itemId] ?? formatQuantityInput(item.quantity)}
                  onChange={(e) => handleInputChange(item, e.target.value)}
                  className="h-6 w-16 px-1 text-center text-sm"
                />
                <span className="text-xs text-gray-500">{item.unit}</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 w-6 p-0"
                  aria-label={`Aumentar ${item.name}`}
                  onClick={() => handleDelta(item, 1)}
                >
                  +
                </Button>
                <span className="text-sm text-gray-500 ml-auto">
                  {formatBRL(item.unitPrice * item.quantity)}
                </span>
              </div>
              {lineError && (
                <p
                  role={lineError === SEM_SALDO_MESSAGE ? 'alert' : undefined}
                  className="text-xs text-red-600"
                >
                  {lineError}
                </p>
              )}
              <Input
                placeholder="Observações..."
                value={item.notes}
                onChange={(e) => onNotesChange(item.itemId, e.target.value)}
                className="h-7 text-xs"
              />
            </div>
          );
        })}
      </div>

      <div className="border-t pt-3 space-y-2 mt-3">
        <div className="flex justify-between text-sm">
          <span className="text-gray-500">Subtotal</span>
          <span>{formatBRL(subtotal)}</span>
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-sm text-gray-500 shrink-0">
            Desconto R$
          </Label>
          <Input
            type="number"
            step="0.01"
            min="0"
            value={discount}
            onChange={(e) => onDiscountChange(Number(e.target.value))}
            className="h-7 text-sm"
          />
        </div>
        <div className="flex justify-between font-bold">
          <span>Total</span>
          <span>{formatBRL(total)}</span>
        </div>
        {error && (
          <p
            role="alert"
            className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-700"
          >
            {error}
          </p>
        )}
        <Button
          className="w-full"
          onClick={onConfirm}
          disabled={items.length === 0 || isSubmitting || hasLineErrors}
        >
          {isSubmitting ? 'Enviando...' : 'Confirmar Pedido'}
        </Button>
      </div>
    </div>
  );
}
