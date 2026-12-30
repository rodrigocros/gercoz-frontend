'use client';

import { useState, type FormEvent } from 'react';
import { useCreateCount, useSectorPolicies } from '@/hooks/use-inventory';
import { useCategories } from '@/hooks/use-products';
import { extractApiError } from '@/lib/api-error';
import {
  INVENTORY_FREQUENCIES,
  inventoryFrequencyLabel,
  type InventoryFrequency,
} from '@/types/item';
import {
  INVENTORY_COUNT_TYPES,
  INVENTORY_COUNT_TYPE_LABELS,
  type CreateCountInput,
  type CreateCountScope,
  type InventoryCountType,
  type ManagerCount,
} from '@/types/inventory';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const ANY = 'all';

interface CountFormProps {
  onSuccess?: (count: ManagerCount) => void;
}

export default function CountForm({ onSuccess }: CountFormProps) {
  const create = useCreateCount();
  const { data: policies = [] } = useSectorPolicies();
  const { data: categories = [] } = useCategories();

  const [type, setType] = useState<InventoryCountType | ''>('');
  const [frequency, setFrequency] = useState<InventoryFrequency | typeof ANY>(
    ANY,
  );
  const [sector, setSector] = useState('');
  const [categoryId, setCategoryId] = useState<string>(ANY);
  const [scheduledFor, setScheduledFor] = useState('');
  const [notes, setNotes] = useState('');
  const [typeError, setTypeError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const typeItems = INVENTORY_COUNT_TYPES.map((value) => ({
    value,
    label: INVENTORY_COUNT_TYPE_LABELS[value],
  }));
  const frequencyItems = [
    { value: ANY, label: 'Qualquer' },
    ...INVENTORY_FREQUENCIES.map((value) => ({
      value,
      label: inventoryFrequencyLabel(value),
    })),
  ];
  const categoryItems = [
    { value: ANY, label: 'Qualquer' },
    ...(categories ?? []).map((category) => ({
      value: category.id,
      label: category.name,
    })),
  ];

  const busy = submitting || create.isPending;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError(null);
    if (!type) {
      setTypeError('Selecione o tipo de contagem');
      return;
    }
    setTypeError(null);

    const payload: CreateCountInput = { type };
    const scope: CreateCountScope = {};
    if (frequency !== ANY) scope.frequency = frequency;
    if (sector.trim()) scope.sector = sector.trim();
    if (categoryId !== ANY) scope.categoryId = categoryId;
    if (Object.keys(scope).length > 0) payload.scope = scope;
    if (scheduledFor) payload.scheduledFor = scheduledFor;
    if (notes.trim()) payload.notes = notes.trim();

    setSubmitting(true);
    try {
      const created = await create.mutateAsync(payload);
      onSuccess?.(created);
    } catch (error) {
      setApiError(extractApiError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        Itens com contagem aberta bloqueiam a criação de uma nova contagem. O
        servidor pode recusar o pedido com conflito (409) informando o item.
      </p>

      <div className="space-y-1">
        <Label htmlFor="count-type">Tipo de contagem</Label>
        <Select
          items={typeItems}
          value={type}
          onValueChange={(value) => {
            setType((value as InventoryCountType) ?? '');
            setTypeError(null);
          }}
        >
          <SelectTrigger
            id="count-type"
            aria-label="Tipo de contagem"
            className="h-11 w-full"
          >
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            {typeItems.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {typeError ? (
          <p role="alert" className="text-sm text-destructive">
            {typeError}
          </p>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="count-frequency">Frequência (opcional)</Label>
          <Select
            items={frequencyItems}
            value={frequency}
            onValueChange={(value) =>
              setFrequency((value as InventoryFrequency | typeof ANY) ?? ANY)
            }
          >
            <SelectTrigger
              id="count-frequency"
              aria-label="Frequência (opcional)"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Qualquer" />
            </SelectTrigger>
            <SelectContent>
              {frequencyItems.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="count-category">Categoria (opcional)</Label>
          <Select
            items={categoryItems}
            value={categoryId}
            onValueChange={(value) => setCategoryId((value as string) ?? ANY)}
          >
            <SelectTrigger
              id="count-category"
              aria-label="Categoria (opcional)"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Qualquer" />
            </SelectTrigger>
            <SelectContent>
              {categoryItems.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="count-sector">Setor (opcional)</Label>
          <Input
            id="count-sector"
            list="count-sector-options"
            className="h-11"
            placeholder="Ex.: Câmara fria"
            value={sector}
            onChange={(event) => setSector(event.target.value)}
          />
          <datalist id="count-sector-options">
            {(policies ?? []).map((policy) => (
              <option key={policy.id} value={policy.sector} />
            ))}
          </datalist>
        </div>

        <div className="space-y-1">
          <Label htmlFor="count-scheduled-for">Data agendada (opcional)</Label>
          <Input
            id="count-scheduled-for"
            type="date"
            className="h-11"
            value={scheduledFor}
            onChange={(event) => setScheduledFor(event.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="count-notes">Observações (opcional)</Label>
        <textarea
          id="count-notes"
          rows={3}
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>

      {apiError ? (
        <p role="alert" className="text-sm text-destructive">
          {apiError}
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button type="submit" className="h-11" disabled={busy}>
          {busy ? 'Salvando...' : 'Salvar contagem'}
        </Button>
      </div>
    </form>
  );
}
