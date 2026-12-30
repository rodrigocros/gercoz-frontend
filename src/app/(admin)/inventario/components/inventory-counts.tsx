'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useInventoryCounts } from '@/hooks/use-inventory';
import { extractApiError } from '@/lib/api-error';
import { formatDate } from '@/lib/datetime';
import {
  INVENTORY_COUNT_STATUSES,
  INVENTORY_COUNT_TYPES,
  inventoryCountStatusLabel,
  inventoryCountStatusVariant,
  inventoryCountTypeLabel,
  type InventoryCountFilters,
  type InventoryCountStatus,
  type InventoryCountType,
  type InventoryCountView,
  type InventoryView,
} from '@/types/inventory';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import CountForm from './count-form';

const ALL = 'all';

interface InventoryCountsProps {
  view: InventoryView;
  canCreate: boolean;
}

const TYPE_OPTIONS = [
  { value: ALL, label: 'Todos' },
  ...INVENTORY_COUNT_TYPES.map((value) => ({
    value,
    label: inventoryCountTypeLabel(value),
  })),
];

const STATUS_OPTIONS = [
  { value: ALL, label: 'Todos' },
  ...INVENTORY_COUNT_STATUSES.map((value) => ({
    value,
    label: inventoryCountStatusLabel(value),
  })),
];

const sectorsOf = (count: InventoryCountView): string[] => {
  const sectors = new Set<string>();
  for (const item of count.items) {
    if ('item' in item && item.item?.storageSector) {
      sectors.add(item.item.storageSector);
    }
  }
  return Array.from(sectors);
};

export default function InventoryCounts({
  view,
  canCreate,
}: InventoryCountsProps) {
  const router = useRouter();
  const [typeFilter, setTypeFilter] = useState<string>(ALL);
  const [statusFilter, setStatusFilter] = useState<string>(ALL);
  const [createdOpen, setCreatedOpen] = useState(false);

  const filters: InventoryCountFilters = { view };
  if (typeFilter !== ALL) {
    filters.type = typeFilter as InventoryCountType;
  }
  if (statusFilter !== ALL) {
    filters.status = statusFilter as InventoryCountStatus;
  }

  const { data: counts = [], isLoading, isError, error } = useInventoryCounts(
    filters,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="counts-type-filter">Filtrar por tipo</Label>
            <Select
              items={TYPE_OPTIONS}
              value={typeFilter}
              onValueChange={(value) => setTypeFilter((value as string) ?? ALL)}
            >
              <SelectTrigger
                id="counts-type-filter"
                aria-label="Filtrar por tipo"
                className="h-11 w-full"
              >
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                {TYPE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="counts-status-filter">Filtrar por status</Label>
            <Select
              items={STATUS_OPTIONS}
              value={statusFilter}
              onValueChange={(value) =>
                setStatusFilter((value as string) ?? ALL)
              }
            >
              <SelectTrigger
                id="counts-status-filter"
                aria-label="Filtrar por status"
                className="h-11 w-full"
              >
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {canCreate ? (
          <Button className="h-11" onClick={() => setCreatedOpen(true)}>
            Nova contagem
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando contagens...</p>
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">
          {extractApiError(error)}
        </p>
      ) : (counts ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma contagem encontrada.
        </p>
      ) : (
        <ul className="space-y-3">
          {(counts ?? []).map((count) => {
            const sectors = sectorsOf(count);
            return (
              <li
                key={count.id}
                data-testid={`count-${count.id}`}
                className="space-y-2 rounded-xl border border-border p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">
                    {inventoryCountTypeLabel(count.type)}
                  </span>
                  <Badge variant={inventoryCountStatusVariant(count.status)}>
                    {inventoryCountStatusLabel(count.status)}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    Data:{' '}
                    {formatDate(count.businessDate ?? count.cutoffAt)}
                  </span>
                </div>

                <p className="text-xs text-muted-foreground">
                  Setor: {sectors.length > 0 ? sectors.join(', ') : '—'}
                </p>
                {count.notes ? (
                  <p className="text-sm">{count.notes}</p>
                ) : null}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {count.items.length}{' '}
                    {count.items.length === 1 ? 'item' : 'itens'}
                  </span>
                  <Link
                    href={`/inventario/${count.id}`}
                    className="inline-flex h-9 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Abrir contagem
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canCreate ? (
        <Dialog open={createdOpen} onOpenChange={setCreatedOpen}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Nova contagem</DialogTitle>
            </DialogHeader>
            <CountForm
              onSuccess={(created) => {
                setCreatedOpen(false);
                router.push(`/inventario/${created.id}`);
              }}
            />
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
