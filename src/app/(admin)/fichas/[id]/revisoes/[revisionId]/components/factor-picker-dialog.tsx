'use client';

import { useMemo, useState } from 'react';
import type { YieldCatalogFactor } from '@/types/yields';
import { formatFactorValue } from '@/lib/yields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface FactorPickerDialogProps {
  title: string;
  factors: YieldCatalogFactor[];
  onSelect: (factor: YieldCatalogFactor) => void;
  onClose: () => void;
}

export default function FactorPickerDialog({
  title,
  factors,
  onSelect,
  onClose,
}: FactorPickerDialogProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return factors;
    return factors.filter((factor) =>
      [
        factor.id,
        factor.food.name,
        factor.method.name,
        factor.category.name,
        factor.descricaoOriginal,
        factor.factorType.name,
      ]
        .join(' ')
        .toLowerCase()
        .includes(term),
    );
  }, [factors, search]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <Input
          aria-label="Buscar fator"
          className="h-11"
          placeholder="Alimento, método, categoria, código..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        {filtered.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            Nenhum fator encontrado.
          </p>
        ) : (
          <ul className="max-h-[55vh] space-y-2 overflow-y-auto">
            {filtered.map((factor) => (
              <li key={factor.id}>
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto w-full justify-between whitespace-normal py-3 text-left"
                  onClick={() => {
                    onSelect(factor);
                    onClose();
                  }}
                >
                  <span className="space-y-0.5">
                    <span className="block font-medium">
                      {factor.food.name} — {factor.method.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {factor.category.name} · {factor.id}
                      {factor.descricaoOriginal
                        ? ` · ${factor.descricaoOriginal}`
                        : ''}
                    </span>
                  </span>
                  <span className="ml-3 shrink-0 font-semibold">
                    {formatFactorValue(factor.fator)}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex justify-end">
          <Button type="button" variant="ghost" className="h-11" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
