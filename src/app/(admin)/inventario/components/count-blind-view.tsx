'use client';

import { useState } from 'react';
import { useCountItem } from '@/hooks/use-inventory';
import { extractApiError } from '@/lib/api-error';
import { formatNumber, parseDecimal } from '@/lib/number';
import type {
  BlindCount,
  BlindCountItem,
  CountItemInput,
} from '@/types/inventory';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface CountBlindViewProps {
  count: BlindCount;
}

const ACTIVE_STATUSES = ['OPEN', 'COUNTING', 'REVIEW'];

const latestQuantity = (item: BlindCountItem): number | null =>
  item.recountQuantity ?? item.countedQuantity;

const hasCompletedRecount = (item: BlindCountItem): boolean =>
  item.recountQuantity !== null || !!item.recountAt;

const isRecountItem = (item: BlindCountItem): boolean =>
  item.status === 'RECOUNT_REQUIRED' || item.recountQuantity !== null;

const initialInputValue = (item: BlindCountItem): string => {
  if (item.status !== 'COUNTED') return '';
  const latest = latestQuantity(item);
  if (latest === null) return '';
  return String(latest).replace('.', ',');
};

export default function CountBlindView({ count }: CountBlindViewProps) {
  const countItem = useCountItem();
  const [values, setValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const countActive = ACTIVE_STATUSES.includes(count.status);

  const handleSave = async (item: BlindCountItem) => {
    const itemId = item.itemId;
    const raw = (values[itemId] ?? initialInputValue(item)).trim();
    if (!raw) {
      setErrors((prev) => ({ ...prev, [itemId]: 'Informe a quantidade' }));
      return;
    }
    const quantity = parseDecimal(raw);
    if (quantity === undefined || !Number.isFinite(quantity)) {
      setErrors((prev) => ({ ...prev, [itemId]: 'Quantidade inválida' }));
      return;
    }
    if (quantity < 0) {
      setErrors((prev) => ({
        ...prev,
        [itemId]: 'Quantidade não pode ser negativa',
      }));
      return;
    }

    setErrors((prev) => ({ ...prev, [itemId]: null }));
    const isRecount = isRecountItem(item);
    const payload: CountItemInput & { id: string; itemId: string } = {
      id: count.id,
      itemId,
      quantity,
      ...(item.unit ? { unit: item.unit } : {}),
      ...(isRecount ? { recount: true } : {}),
    };
    const note = (notes[itemId] ?? '').trim();
    if (note) payload.notes = note;

    setSavingId(itemId);
    try {
      await countItem.mutateAsync(payload);
      setValues((prev) => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
      setNotes((prev) => ({ ...prev, [itemId]: '' }));
    } catch (error) {
      setErrors((prev) => ({
        ...prev,
        [itemId]: extractApiError(error),
      }));
    } finally {
      setSavingId(null);
    }
  };

  if (count.items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum item nesta contagem.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {!countActive ? (
        <p className="rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
          Contagem encerrada — somente leitura.
        </p>
      ) : null}
      <ul className="space-y-3">
        {count.items.map((item) => {
          const editable =
            countActive &&
            item.status !== 'VALIDATED' &&
            item.status !== 'EXCLUDED';
          const isRequestedRecount = item.status === 'RECOUNT_REQUIRED';
          const completedRecount = hasCompletedRecount(item);
          const effectiveQuantity = latestQuantity(item);
          const inputValue = values[item.itemId] ?? initialInputValue(item);
          const itemError = errors[item.itemId];
          const saving = savingId === item.itemId;

          return (
            <li
              key={item.itemId}
              data-testid={`blind-item-${item.itemId}`}
              className="space-y-3 rounded-xl border border-border p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{item.name}</span>
                {item.unit ? (
                  <span className="text-xs text-muted-foreground">
                    Unidade: {item.unit}
                  </span>
                ) : null}

                {item.status === 'PENDING' ? (
                  <Badge variant="destructive">Não contado</Badge>
                ) : null}
                {item.status === 'COUNTED' ? (
                  effectiveQuantity === 0 ? (
                    <Badge className="bg-emerald-100 text-emerald-900 hover:bg-emerald-100">
                      0 (zero contado)
                    </Badge>
                  ) : effectiveQuantity !== null ? (
                    <Badge variant="secondary">
                      Contado: {formatNumber(effectiveQuantity)}{' '}
                      {item.unit ?? ''}
                    </Badge>
                  ) : (
                    <Badge variant="secondary">Contado</Badge>
                  )
                ) : null}
                {completedRecount ? (
                  <Badge variant="outline">Recontado</Badge>
                ) : null}
                {item.status === 'RECOUNT_REQUIRED' ? (
                  <Badge variant="destructive">Recontagem solicitada</Badge>
                ) : null}
                {item.status === 'VALIDATED' ? (
                  <Badge variant="secondary">Validado</Badge>
                ) : null}
                {item.status === 'EXCLUDED' ? (
                  <Badge variant="outline">Excluído</Badge>
                ) : null}
              </div>

              {item.status === 'RECOUNT_REQUIRED' &&
              effectiveQuantity !== null ? (
                <p className="text-sm text-muted-foreground">
                  Contagem anterior: {formatNumber(effectiveQuantity)}{' '}
                  {item.unit ?? ''}
                </p>
              ) : null}

              {item.notes ? (
                <p className="text-sm text-muted-foreground">
                  Observação/Motivo: {item.notes}
                </p>
              ) : null}

              {editable ? (
                <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <div className="space-y-1">
                    <Label htmlFor={`blind-qty-${item.itemId}`}>
                      Quantidade de {item.name}
                    </Label>
                    <Input
                      id={`blind-qty-${item.itemId}`}
                      inputMode="decimal"
                      placeholder="0"
                      className="h-11"
                      aria-invalid={!!itemError || undefined}
                      value={inputValue}
                      onChange={(event) => {
                        const value = event.target.value;
                        setValues((prev) => ({
                          ...prev,
                          [item.itemId]: value,
                        }));
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`blind-notes-${item.itemId}`}>
                      Observações de {item.name}
                    </Label>
                    <Input
                      id={`blind-notes-${item.itemId}`}
                      className="h-11"
                      value={notes[item.itemId] ?? ''}
                      onChange={(event) => {
                        const value = event.target.value;
                        setNotes((prev) => ({
                          ...prev,
                          [item.itemId]: value,
                        }));
                      }}
                    />
                  </div>
                  <Button
                    type="button"
                    className="h-11"
                    disabled={saving}
                    aria-label={
                      isRequestedRecount
                        ? `Salvar recontagem de ${item.name}`
                        : `Salvar contagem de ${item.name}`
                    }
                    onClick={() => handleSave(item)}
                  >
                    {saving
                      ? 'Salvando...'
                      : isRequestedRecount
                        ? 'Salvar recontagem'
                        : 'Salvar contagem'}
                  </Button>
                </div>
              ) : null}

              {itemError ? (
                <p role="alert" className="text-sm text-destructive">
                  {itemError}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
