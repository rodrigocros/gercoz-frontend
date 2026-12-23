'use client';

import { useMemo, useState } from 'react';
import { useCatalogFactors } from '@/hooks/use-yields';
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

const PAGE_SIZE = 20;

export default function FactorPickerDialog({
  title,
  factors,
  onSelect,
  onClose,
}: FactorPickerDialogProps) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isFetching } = useCatalogFactors({
    ...(search.trim() ? { search: search.trim() } : {}),
    page,
    pageSize: PAGE_SIZE,
  });

  const totalPages = Array.isArray(data)
    ? Math.max(1, Math.ceil(data.length / PAGE_SIZE))
    : data?.totalPages ?? 1;

  const filtered = useMemo(() => {
    const remoteItems = Array.isArray(data) ? data : data?.items ?? [];
    const byId = new Map<string, YieldCatalogFactor>();
    for (const factor of factors) byId.set(factor.id, factor);
    for (const factor of remoteItems) byId.set(factor.id, factor);

    const term = search.trim().toLowerCase();
    const merged = Array.from(byId.values());
    if (!term) return merged;

    return merged.filter((factor) =>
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
  }, [factors, data, search]);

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
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />

        {isLoading ? (
          <p className="py-4 text-sm text-muted-foreground">
            Carregando fatores...
          </p>
        ) : filtered.length === 0 ? (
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

        {totalPages > 1 ? (
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Página {page} de {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-9"
                disabled={page <= 1 || isFetching}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Anterior
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-9"
                disabled={page >= totalPages || isFetching}
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
              >
                Próxima
              </Button>
            </div>
          </div>
        ) : null}

        <div className="flex justify-end">
          <Button type="button" variant="ghost" className="h-11" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
