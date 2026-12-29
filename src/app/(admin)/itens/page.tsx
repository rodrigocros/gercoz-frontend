'use client';
import { useState } from 'react';
import { useArchiveItem, useItems } from '@/hooks/use-items';
import type { ItemFilters } from '@/hooks/use-items';
import { useCategories } from '@/hooks/use-products';
import type { Category } from '@/hooks/use-products';
import {
  INVENTORY_FREQUENCIES,
  ITEM_KINDS,
  ITEM_KIND_LABELS,
  ITEM_PERMISSIONS,
  ITEM_PERMISSION_FIELDS,
  ITEM_PERMISSION_LABELS,
  inventoryFrequencyLabel,
} from '@/types/item';
import type {
  InventoryFrequency,
  ItemKind,
  ItemPermission,
  ItemView,
} from '@/types/item';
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
import { Dialog, DialogContent } from '@/components/ui/dialog';
import ItemForm from './components/item-form';
import ItemList from './components/item-list';

const ALL = 'all';

const KIND_FILTER_ITEMS = [
  { value: ALL, label: 'Todas' },
  ...ITEM_KINDS.map((kind) => ({ value: kind, label: ITEM_KIND_LABELS[kind] })),
];

const PERMISSION_FILTER_ITEMS = [
  { value: ALL, label: 'Todas' },
  ...ITEM_PERMISSIONS.map((permission) => ({
    value: permission,
    label: ITEM_PERMISSION_LABELS[permission],
  })),
];

const FREQUENCY_FILTER_ITEMS = [
  { value: ALL, label: 'Todas' },
  ...INVENTORY_FREQUENCIES.map((frequency) => ({
    value: frequency,
    label: inventoryFrequencyLabel(frequency),
  })),
];

const STATUS_FILTER_ITEMS = [
  { value: ALL, label: 'Todos' },
  { value: 'active', label: 'Ativos' },
  { value: 'inactive', label: 'Inativos' },
];

export default function ItensPage() {
  const [search, setSearch] = useState('');
  const [permissionFilter, setPermissionFilter] = useState<string>(ALL);
  const [kindFilter, setKindFilter] = useState<string>(ALL);
  const [categoryFilter, setCategoryFilter] = useState<string>(ALL);
  const [sectorFilter, setSectorFilter] = useState<string>(ALL);
  const [frequencyFilter, setFrequencyFilter] = useState<string>(ALL);
  const [statusFilter, setStatusFilter] = useState<string>(ALL);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ItemView | null>(null);

  const { data: categories = [] } = useCategories();
  const archiveItem = useArchiveItem();

  const filters: ItemFilters = {
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(permissionFilter !== ALL
      ? { permission: permissionFilter as ItemPermission }
      : {}),
    ...(kindFilter !== ALL ? { kind: kindFilter as ItemKind } : {}),
    ...(categoryFilter !== ALL ? { categoryId: categoryFilter } : {}),
    ...(sectorFilter !== ALL ? { sector: sectorFilter } : {}),
    ...(frequencyFilter !== ALL
      ? { frequency: frequencyFilter as InventoryFrequency }
      : {}),
    ...(statusFilter !== ALL
      ? { active: statusFilter === 'active' }
      : {}),
  };

  // A busca do backend cobre nome/código; a lista completa permite também
  // filtrar por categoria e manter os demais filtros consistentes na tela.
  const { data: allItems = [] } = useItems();
  const { data: serverItems = [], isLoading } = useItems(filters);

  const source = allItems.length > 0 ? allItems : serverItems;
  const term = search.trim().toLowerCase();

  const items = (source as ItemView[]).filter((item: ItemView) => {
    if (term) {
      const matchesSearch =
        item.name.toLowerCase().includes(term) ||
        (item.code ?? '').toLowerCase().includes(term) ||
        (item.categoryName ?? '').toLowerCase().includes(term);
      if (!matchesSearch) return false;
    }
    if (permissionFilter !== ALL) {
      const field =
        ITEM_PERMISSION_FIELDS[permissionFilter as ItemPermission];
      if (!item[field]) return false;
    }
    if (kindFilter !== ALL && item.kind !== kindFilter) return false;
    if (categoryFilter !== ALL && item.categoryId !== categoryFilter) {
      return false;
    }
    if (sectorFilter !== ALL && item.storageSector !== sectorFilter) {
      return false;
    }
    if (
      frequencyFilter !== ALL &&
      item.inventoryFrequency !== frequencyFilter
    ) {
      return false;
    }
    if (statusFilter === 'active' && !item.isActive) return false;
    if (statusFilter === 'inactive' && item.isActive) return false;
    return true;
  });

  const categoryOptions = [
    { value: ALL, label: 'Todas' },
    ...((categories ?? []) as Category[]).map((category) => ({
      value: category.id,
      label: category.name,
    })),
  ];

  const sectorOptions = [
    ALL,
    ...Array.from(
      new Set(
        (source as ItemView[])
          .map((item: ItemView) => item.storageSector)
          .filter((sector): sector is string => !!sector),
      ),
    ),
  ];

  const handleArchive = async (item: ItemView) => {
    try {
      await archiveItem.mutateAsync(item.id);
    } catch {
      // Erros de arquivamento são exibidos pelo estado global de notificações.
    }
  };

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Itens/SKU</h1>
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          Novo item
        </Button>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <Label htmlFor="items-search">Buscar</Label>
          <Input
            id="items-search"
            placeholder="Buscar por nome ou código"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="items-permission-filter">Filtrar por permissão</Label>
          <Select
            items={PERMISSION_FILTER_ITEMS}
            value={permissionFilter}
            onValueChange={(value) =>
              setPermissionFilter((value as string) ?? ALL)
            }
          >
            <SelectTrigger
              id="items-permission-filter"
              aria-label="Filtrar por permissão"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Todas" />
            </SelectTrigger>
            <SelectContent>
              {PERMISSION_FILTER_ITEMS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="items-kind-filter">Filtrar por classificação</Label>
          <Select
            items={KIND_FILTER_ITEMS}
            value={kindFilter}
            onValueChange={(value) => setKindFilter((value as string) ?? ALL)}
          >
            <SelectTrigger
              id="items-kind-filter"
              aria-label="Filtrar por classificação"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Todas" />
            </SelectTrigger>
            <SelectContent>
              {KIND_FILTER_ITEMS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="items-category-filter">Filtrar por categoria</Label>
          <Select
            items={categoryOptions}
            value={categoryFilter}
            onValueChange={(value) =>
              setCategoryFilter((value as string) ?? ALL)
            }
          >
            <SelectTrigger
              id="items-category-filter"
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

        <div className="space-y-1">
          <Label htmlFor="items-sector-filter">Filtrar por setor</Label>
          <Select
            items={sectorOptions.map((sector) => ({
              value: sector,
              label: sector === ALL ? 'Todos' : sector,
            }))}
            value={sectorFilter}
            onValueChange={(value) =>
              setSectorFilter((value as string) ?? ALL)
            }
          >
            <SelectTrigger
              id="items-sector-filter"
              aria-label="Filtrar por setor"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              {sectorOptions.map((sector) => (
                <SelectItem key={sector} value={sector}>
                  {sector === ALL ? 'Todos' : sector}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="items-frequency-filter">
            Filtrar por frequência
          </Label>
          <Select
            items={FREQUENCY_FILTER_ITEMS}
            value={frequencyFilter}
            onValueChange={(value) =>
              setFrequencyFilter((value as string) ?? ALL)
            }
          >
            <SelectTrigger
              id="items-frequency-filter"
              aria-label="Filtrar por frequência"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Todas" />
            </SelectTrigger>
            <SelectContent>
              {FREQUENCY_FILTER_ITEMS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="items-status-filter">Filtrar por status</Label>
          <Select
            items={STATUS_FILTER_ITEMS}
            value={statusFilter}
            onValueChange={(value) => setStatusFilter((value as string) ?? ALL)}
          >
            <SelectTrigger
              id="items-status-filter"
              aria-label="Filtrar por status"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTER_ITEMS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <p className="text-gray-500">Carregando...</p>
      ) : items.length === 0 ? (
        <p className="text-gray-500">Nenhum item encontrado.</p>
      ) : (
        <ItemList
          items={items}
          onEdit={(item) => {
            setEditing(item);
            setFormOpen(true);
          }}
          onArchive={handleArchive}
        />
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <ItemForm
            key={editing?.id ?? 'new'}
            item={editing}
            onSuccess={() => {
              setFormOpen(false);
              setEditing(null);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
