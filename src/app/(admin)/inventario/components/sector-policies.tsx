'use client';

import { useState, type FormEvent } from 'react';
import {
  useSectorPolicies,
  useUpsertSectorPolicy,
} from '@/hooks/use-inventory';
import { extractApiError } from '@/lib/api-error';
import {
  INVENTORY_FREQUENCIES,
  inventoryFrequencyLabel,
  type InventoryFrequency,
} from '@/types/item';
import { Badge } from '@/components/ui/badge';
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

const FREQUENCY_ITEMS = INVENTORY_FREQUENCIES.map((value) => ({
  value,
  label: inventoryFrequencyLabel(value),
}));

export default function SectorPolicies() {
  const { data: policies = [], isLoading, isError, error } = useSectorPolicies();
  const upsert = useUpsertSectorPolicy();

  const [sector, setSector] = useState('');
  const [frequency, setFrequency] = useState<InventoryFrequency>('MONTHLY');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const busy = submitting || upsert.isPending;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaved(false);
    const trimmed = sector.trim();
    if (!trimmed) {
      setErrorMessage('Informe o setor');
      return;
    }
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await upsert.mutateAsync({ sector: trimmed, frequency });
      setSector('');
      setSaved(true);
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-border p-4">
        <h2 className="mb-3 text-lg font-semibold">Políticas de setor</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          A frequência do setor é usada quando o item e a categoria não definem
          uma frequência própria.
        </p>

        {isError ? (
          <p role="alert" className="mb-3 text-sm text-destructive">
            {extractApiError(error)}
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="policy-sector">Setor</Label>
            <Input
              id="policy-sector"
              className="h-11"
              placeholder="Ex.: Câmara fria"
              value={sector}
              onChange={(event) => {
                setSector(event.target.value);
                setErrorMessage(null);
                setSaved(false);
              }}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="policy-frequency">Frequência</Label>
            <Select
              items={FREQUENCY_ITEMS}
              value={frequency}
              onValueChange={(value) => {
                setFrequency((value as InventoryFrequency) ?? 'MONTHLY');
                setSaved(false);
              }}
            >
              <SelectTrigger
                id="policy-frequency"
                aria-label="Frequência"
                className="h-11 w-full"
              >
                <SelectValue placeholder="Mensal" />
              </SelectTrigger>
              <SelectContent>
                {FREQUENCY_ITEMS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-end">
            <Button type="submit" className="h-11 w-full" disabled={busy}>
              {busy ? 'Salvando...' : 'Salvar política'}
            </Button>
          </div>
        </form>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {errorMessage}
          </p>
        ) : null}
        {saved ? (
          <p role="status" className="mt-3 text-sm text-emerald-700">
            Política salva
          </p>
        ) : null}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold">Políticas cadastradas</h3>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : isError ? null : (policies ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma política de setor cadastrada.
          </p>
        ) : (
          <ul className="divide-y rounded-xl border border-border">
            {(policies ?? []).map((policy) => (
              <li
                key={policy.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium">{policy.sector}</span>
                  <Badge variant="secondary">
                    {inventoryFrequencyLabel(policy.frequency)}
                  </Badge>
                </div>
                <Button
                  variant="outline"
                  className="h-9"
                  aria-label={`Editar política de ${policy.sector}`}
                  onClick={() => {
                    setSector(policy.sector);
                    setFrequency(policy.frequency);
                    setErrorMessage(null);
                    setSaved(false);
                  }}
                >
                  Editar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
