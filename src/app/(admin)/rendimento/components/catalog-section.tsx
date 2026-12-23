'use client';

import { useState } from 'react';
import {
  useCatalogFactors,
  useCatalogMeta,
  useDeleteCatalogFactor,
} from '@/hooks/use-yields';
import type { CatalogFilters, YieldCatalogFactor } from '@/types/yields';
import { formatFactorValue } from '@/lib/yields';
import { formatPercent } from '@/lib/number';
import { extractApiError } from '@/lib/api-error';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import CatalogFactorDialog from './catalog-factor-dialog';
import TestRecordBadge from '@/components/test-record-badge';

const formatRange = (min: number | null, max: number | null): string => {
  if (min === null && max === null) return '—';
  if (min !== null && max !== null) {
    return `${formatFactorValue(min)} – ${formatFactorValue(max)}`;
  }
  return min !== null
    ? `≥ ${formatFactorValue(min)}`
    : `≤ ${formatFactorValue(max)}`;
};

export default function CatalogSection() {
  const [categoryId, setCategoryId] = useState('');
  const [foodId, setFoodId] = useState('');
  const [methodId, setMethodId] = useState('');
  const [factorTypeId, setFactorTypeId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<YieldCatalogFactor | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: meta } = useCatalogMeta();
  const categories = meta?.categories ?? [];
  const foodOptions = (meta?.foods ?? []).filter(
    (food) => !categoryId || food.categoryIds.includes(categoryId),
  );
  const methods = meta?.methods ?? [];
  const factorTypes = meta?.factorTypes ?? [];

  const pageSize = 50;
  const params: CatalogFilters = {
    ...(categoryId ? { categoryId } : {}),
    ...(foodId ? { foodId } : {}),
    ...(methodId ? { methodId } : {}),
    ...(factorTypeId ? { factorTypeId } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
    page,
    pageSize,
  };
  const { data: catalogPage, isLoading } = useCatalogFactors(params);
  const factors = Array.isArray(catalogPage)
    ? catalogPage
    : catalogPage?.items ?? [];
  const total = Array.isArray(catalogPage)
    ? catalogPage.length
    : catalogPage?.total ?? factors.length;
  const totalPages = Array.isArray(catalogPage)
    ? Math.max(1, Math.ceil(catalogPage.length / pageSize))
    : catalogPage?.totalPages ?? Math.max(1, Math.ceil(total / pageSize));
  const remove = useDeleteCatalogFactor();

  const handleCategoryChange = (value: string) => {
    setCategoryId(value);
    setPage(1);
    if (value && foodId) {
      const selectedFood = meta?.foods.find((food) => food.id === foodId);
      if (selectedFood && !selectedFood.categoryIds.includes(value)) {
        setFoodId('');
      }
    }
  };

  const openCreate = () => {
    setActionError(null);
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (factor: YieldCatalogFactor) => {
    setActionError(null);
    setEditing(factor);
    setFormOpen(true);
  };

  const handleDelete = async (factor: YieldCatalogFactor) => {
    setActionError(null);
    try {
      await remove.mutateAsync({ id: factor.id });
    } catch (error) {
      setActionError(extractApiError(error));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-48 space-y-2">
          <Label htmlFor="catalog-category">Categoria</Label>
          <Select
            items={[
              { label: 'Todas', value: '' },
              ...categories.map((item) => ({ label: item.name, value: item.id })),
            ]}
            value={categoryId || null}
            onValueChange={(value) =>
              handleCategoryChange((value as string) ?? '')
            }
          >
            <SelectTrigger id="catalog-category" className="h-11 w-full">
              <SelectValue placeholder="Todas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todas</SelectItem>
              {categories.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-56 space-y-2">
          <Label htmlFor="catalog-food">Alimento</Label>
          <Select
            items={[
              { label: 'Todos', value: '' },
              ...foodOptions.map((item) => ({
                label: item.name,
                value: item.id,
              })),
            ]}
            value={foodId || null}
            onValueChange={(value) => {
              setFoodId((value as string) ?? '');
              setPage(1);
            }}
          >
            <SelectTrigger id="catalog-food" className="h-11 w-full">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todos</SelectItem>
              {foodOptions.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-56 space-y-2">
          <Label htmlFor="catalog-method">Método</Label>
          <Select
            items={[
              { label: 'Todos', value: '' },
              ...methods.map((item) => ({ label: item.name, value: item.id })),
            ]}
            value={methodId || null}
            onValueChange={(value) => {
              setMethodId((value as string) ?? '');
              setPage(1);
            }}
          >
            <SelectTrigger id="catalog-method" className="h-11 w-full">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todos</SelectItem>
              {methods.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-60 space-y-2">
          <Label htmlFor="catalog-factor-type">Tipo de fator</Label>
          <Select
            items={[
              { label: 'Todos', value: '' },
              ...factorTypes.map((item) => ({
                label: item.name,
                value: item.id,
              })),
            ]}
            value={factorTypeId || null}
            onValueChange={(value) => {
              setFactorTypeId((value as string) ?? '');
              setPage(1);
            }}
          >
            <SelectTrigger id="catalog-factor-type" className="h-11 w-full">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todos</SelectItem>
              {factorTypes.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-64 space-y-2">
          <Label htmlFor="catalog-search">Buscar</Label>
          <Input
            id="catalog-search"
            className="h-11"
            placeholder="Alimento, descrição, código..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </div>

        <Button type="button" className="h-11" onClick={openCreate}>
          Novo fator
        </Button>
      </div>

      {actionError ? (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      ) : null}

      {isLoading ? (
        <p className="text-gray-500">Carregando...</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Categoria</TableHead>
                <TableHead>Alimento</TableHead>
                <TableHead>Descrição original</TableHead>
                <TableHead>Método</TableHead>
                <TableHead>Tipo de fator</TableHead>
                <TableHead>Fator</TableHead>
                <TableHead>Rendimento</TableHead>
                <TableHead>Amostras</TableHead>
                <TableHead>Faixa</TableHead>
                <TableHead>Base</TableHead>
                <TableHead>Fonte</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {factors.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={13}
                    className="py-6 text-center text-gray-500"
                  >
                    Nenhum fator encontrado no catálogo.
                  </TableCell>
                </TableRow>
              ) : (
                factors.map((factor) => (
                  <TableRow key={factor.id}>
                    <TableCell>{factor.category.name}</TableCell>
                    <TableCell className="font-medium">
                      <span className="flex items-center gap-2">
                        {factor.food.name}
                        <TestRecordBadge
                          values={[
                            factor.id,
                            factor.food.name,
                            factor.descricaoOriginal,
                          ]}
                        />
                      </span>
                      <span className="block text-xs text-gray-500">
                        {factor.id}
                      </span>
                    </TableCell>
                    <TableCell className="min-w-[200px] text-sm">
                      {factor.descricaoOriginal}
                    </TableCell>
                    <TableCell>{factor.method.name}</TableCell>
                    <TableCell>{factor.factorType.name}</TableCell>
                    <TableCell>{formatFactorValue(factor.fator)}</TableCell>
                    <TableCell>
                      {formatPercent(factor.rendimentoPercentual, 2)}
                    </TableCell>
                    <TableCell>
                      {factor.sampleSize ?? '—'}
                      {factor.incerteza ? (
                        <span className="block text-xs text-gray-500">
                          {factor.incerteza}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {formatRange(factor.minFactor, factor.maxFactor)}
                    </TableCell>
                    <TableCell className="min-w-[220px] text-xs">
                      {factor.denominator.name} → {factor.numerator.name}
                    </TableCell>
                    <TableCell className="min-w-[160px] text-sm">
                      {factor.source.url ? (
                        <a
                          href={factor.source.url}
                          target="_blank"
                          rel="noreferrer"
                          className="underline"
                        >
                          {factor.source.name}
                        </a>
                      ) : (
                        factor.source.name
                      )}
                      {factor.localizador ? (
                        <span className="block text-xs text-gray-500">
                          {factor.localizador}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="min-w-[160px] text-sm">
                      {factor.status.name}
                      {factor.observacao ? (
                        <span
                          className="block text-xs text-gray-500"
                          title={factor.observacao}
                        >
                          {factor.observacao}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {factor.isManual ? (
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="h-11"
                            onClick={() => openEdit(factor)}
                          >
                            Editar
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            className="h-11"
                            onClick={() => handleDelete(factor)}
                          >
                            Excluir
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-500">Catálogo</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {total > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-muted-foreground">
            {total} {total === 1 ? 'fator' : 'fatores'} · página {page} de{' '}
            {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Anterior
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            >
              Próxima
            </Button>
          </div>
        </div>
      ) : null}

      {formOpen ? (
        <CatalogFactorDialog
          factor={editing}
          meta={meta}
          onClose={() => setFormOpen(false)}
        />
      ) : null}
    </div>
  );
}
