'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useInventorySchedule } from '@/hooks/use-inventory';
import { extractApiError } from '@/lib/api-error';
import { formatDate } from '@/lib/datetime';
import { formatQuantity } from '@/lib/number';
import {
  INVENTORY_FREQUENCIES,
  inventoryFrequencyLabel,
  type InventoryFrequency,
} from '@/types/item';
import {
  inventoryCountStatusLabel,
  inventoryCountTypeLabel,
  type InventorySchedule,
  type InventoryView,
  type ScheduleItem,
} from '@/types/inventory';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const ALL = 'all';

interface InventoryAgendaProps {
  view: InventoryView;
}

interface CategorySection {
  categoryId: string | null;
  categoryName: string | null;
  items: ScheduleItem[];
}

interface SectorSection {
  sector: string | null;
  categories: CategorySection[];
}

interface FrequencySection {
  frequency: InventoryFrequency;
  sectors: SectorSection[];
  totalItems: number;
}

const groupSchedule = (schedule: InventorySchedule | undefined): FrequencySection[] => {
  const sections: FrequencySection[] = [];
  for (const group of schedule?.groups ?? []) {
    let frequencySection = sections.find(
      (section) => section.frequency === group.frequency,
    );
    if (!frequencySection) {
      frequencySection = {
        frequency: group.frequency,
        sectors: [],
        totalItems: 0,
      };
      sections.push(frequencySection);
    }
    let sectorSection = frequencySection.sectors.find(
      (section) => section.sector === (group.sector ?? null),
    );
    if (!sectorSection) {
      sectorSection = { sector: group.sector ?? null, categories: [] };
      frequencySection.sectors.push(sectorSection);
    }
    sectorSection.categories.push({
      categoryId: group.categoryId ?? null,
      categoryName: group.categoryName ?? null,
      items: group.items,
    });
    frequencySection.totalItems += group.items.length;
  }
  return sections;
};

export default function InventoryAgenda({ view }: InventoryAgendaProps) {
  const today = useMemo(() => {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }, []);
  const [date, setDate] = useState(today);
  const [frequencyFilter, setFrequencyFilter] = useState<string>(ALL);
  const [sectorFilter, setSectorFilter] = useState<string>(ALL);
  const [categoryFilter, setCategoryFilter] = useState<string>(ALL);

  const { data: schedule, isLoading, isError, error } = useInventorySchedule(
    date,
    view,
  );

  const allGroups = schedule?.groups ?? [];
  const totalItems = allGroups.reduce(
    (sum, group) => sum + group.items.length,
    0,
  );
  const openCountIds = new Set(
    allGroups.flatMap((group) =>
      group.items
        .map((item) => item.openCount?.countId)
        .filter((id): id is string => !!id),
    ),
  );

  const frequencyOptions = [
    { value: ALL, label: 'Todas' },
    ...INVENTORY_FREQUENCIES.filter((frequency) =>
      allGroups.some((group) => group.frequency === frequency),
    ).map((frequency) => ({
      value: frequency,
      label: inventoryFrequencyLabel(frequency),
    })),
  ];

  const sectorValues = Array.from(
    new Set(
      allGroups.map((group) => group.sector?.trim() || 'Sem setor'),
    ),
  );
  const sectorOptions = [
    { value: ALL, label: 'Todos' },
    ...sectorValues.map((sector) => ({ value: sector, label: sector })),
  ];

  const categoryValues = new Map<string, string>();
  for (const group of allGroups) {
    if (group.categoryId) {
      categoryValues.set(group.categoryId, group.categoryName ?? group.categoryId);
    } else {
      categoryValues.set('Sem categoria', group.categoryName ?? 'Sem categoria');
    }
  }
  const categoryOptions = [
    { value: ALL, label: 'Todas' },
    ...Array.from(categoryValues.entries()).map(([value, label]) => ({
      value,
      label,
    })),
  ];

  const filteredSchedule: InventorySchedule | undefined = schedule
    ? {
        ...schedule,
        groups: allGroups
          .filter((group) => {
            if (
              frequencyFilter !== ALL &&
              group.frequency !== frequencyFilter
            ) {
              return false;
            }
            if (
              sectorFilter !== ALL &&
              (group.sector?.trim() || 'Sem setor') !== sectorFilter
            ) {
              return false;
            }
            if (categoryFilter !== ALL) {
              const groupCategory = group.categoryId ?? 'Sem categoria';
              if (groupCategory !== categoryFilter) return false;
            }
            return true;
          })
          .map((group) => ({
            ...group,
            items: group.items.filter((item) => {
              if (
                categoryFilter !== ALL &&
                (item.categoryId ?? 'Sem categoria') !== categoryFilter
              ) {
                return false;
              }
              return true;
            }),
          }))
          .filter((group) => group.items.length > 0),
      }
    : undefined;

  const sections = groupSchedule(filteredSchedule);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-1">
          <Label htmlFor="inventory-date">Data</Label>
          <Input
            id="inventory-date"
            type="date"
            className="h-11"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>

        <div className="rounded-lg border border-border p-3">
          <p className="text-xs text-muted-foreground">Data da agenda</p>
          <p className="font-medium">{schedule?.date ?? date}</p>
        </div>

        <div className="rounded-lg border border-border p-3">
          <p className="text-xs text-muted-foreground">Semana</p>
          <p className="font-medium">{schedule?.weekKey ?? '—'}</p>
        </div>

        <div className="rounded-lg border border-border p-3">
          <p className="text-xs text-muted-foreground">Mês</p>
          <p className="font-medium">{schedule?.monthKey ?? '—'}</p>
        </div>

        <div className="rounded-lg border border-border p-3">
          <p className="text-xs text-muted-foreground">Itens devidos</p>
          <p className="font-medium" data-testid="metric-due-items">
            {totalItems}
          </p>
        </div>

        <div className="rounded-lg border border-border p-3">
          <p className="text-xs text-muted-foreground">Contagens abertas</p>
          <p className="font-medium" data-testid="metric-open-counts">
            {openCountIds.size}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="inventory-frequency-filter">
            Filtrar por frequência
          </Label>
          <Select
            items={frequencyOptions}
            value={frequencyFilter}
            onValueChange={(value) => setFrequencyFilter((value as string) ?? ALL)}
          >
            <SelectTrigger
              id="inventory-frequency-filter"
              aria-label="Filtrar por frequência"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Todas" />
            </SelectTrigger>
            <SelectContent>
              {frequencyOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="inventory-sector-filter">Filtrar por setor</Label>
          <Select
            items={sectorOptions}
            value={sectorFilter}
            onValueChange={(value) => setSectorFilter((value as string) ?? ALL)}
          >
            <SelectTrigger
              id="inventory-sector-filter"
              aria-label="Filtrar por setor"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              {sectorOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="inventory-category-filter">
            Filtrar por categoria
          </Label>
          <Select
            items={categoryOptions}
            value={categoryFilter}
            onValueChange={(value) => setCategoryFilter((value as string) ?? ALL)}
          >
            <SelectTrigger
              id="inventory-category-filter"
              aria-label="Filtrar por categoria"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Todas" />
            </SelectTrigger>
            <SelectContent>
              {categoryOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando agenda...</p>
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">
          {extractApiError(error)}
        </p>
      ) : sections.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum item devido para os filtros selecionados.
        </p>
      ) : (
        <div className="space-y-5">
          {sections.map((section) => (
            <section
              key={section.frequency}
              aria-label={`Frequência ${inventoryFrequencyLabel(section.frequency)}`}
              className="space-y-3"
            >
              <h2 className="text-lg font-semibold">
                {inventoryFrequencyLabel(section.frequency)}{' '}
                <span className="text-sm font-normal text-muted-foreground">
                  ({section.totalItems}{' '}
                  {section.totalItems === 1 ? 'item' : 'itens'})
                </span>
              </h2>

              {section.sectors.map((sectorSection) => (
                <div
                  key={sectorSection.sector ?? 'sem-setor'}
                  className="space-y-3 rounded-xl border border-border p-4"
                >
                  <h3 className="text-sm font-semibold">
                    Setor: {sectorSection.sector ?? 'Sem setor'}
                  </h3>

                  {sectorSection.categories.map((categorySection) => (
                    <div
                      key={
                        categorySection.categoryId ??
                        `sem-categoria-${categorySection.categoryName ?? ''}`
                      }
                      className="space-y-2"
                    >
                      <h4 className="text-sm font-medium text-muted-foreground">
                        Categoria:{' '}
                        {categorySection.categoryName ?? 'Sem categoria'}
                      </h4>

                      <ul className="divide-y rounded-lg border border-border">
                        {categorySection.items.map((item) => (
                          <li
                            key={item.itemId}
                            className="p-3"
                            data-testid={`schedule-item-${item.itemId}`}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{item.name}</span>
                              <span className="text-xs text-muted-foreground">
                                Unidade: {item.unit}
                              </span>
                              <Badge variant="destructive">Devido</Badge>
                              {item.openCount ? (
                                <Link
                                  href={`/inventario/${item.openCount.countId}`}
                                  className="inline-flex items-center"
                                >
                                  <Badge variant="outline">
                                    Contagem aberta ·{' '}
                                    {inventoryCountStatusLabel(
                                      item.openCount.status,
                                    )}
                                  </Badge>
                                </Link>
                              ) : null}
                            </div>

                            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                              {item.lastValidated ? (
                                <span>
                                  Último inventário:{' '}
                                  {formatDate(
                                    item.lastValidated.businessDate ??
                                      item.lastValidated.validatedAt,
                                  )}{' '}
                                  ·{' '}
                                  {inventoryCountTypeLabel(
                                    item.lastValidated.type,
                                  )}
                                </span>
                              ) : (
                                <span>Nunca validado</span>
                              )}
                              {view === 'manager' &&
                              typeof item.stock === 'number' ? (
                                <span>
                                  Saldo:{' '}
                                  {formatQuantity(item.stock, item.unit)}
                                </span>
                              ) : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
