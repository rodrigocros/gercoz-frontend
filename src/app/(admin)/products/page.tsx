'use client';
import { useState } from 'react';
import { useProducts, useDeleteProduct, useCategories, useProduct, useUpdateProduct } from '@/hooks/use-products';
import type { Product, Category } from '@/hooks/use-products';
import { useItems } from '@/hooks/use-items';
import type { ItemView } from '@/types/item';
import {
  ITEM_KINDS,
  ITEM_KIND_LABELS,
  inventoryFrequencyLabel,
  itemKindLabel,
} from '@/types/item';
import type { ItemKind } from '@/types/item';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ProductForm from './components/product-form';
import FichaTecnicaModal from './components/ficha-tecnica-modal';
import TestRecordBadge from '@/components/test-record-badge';
import { formatBRL, formatPercent } from '@/lib/number';

const ALL = 'all';

const KIND_FILTER_ITEMS = [
  { value: ALL, label: 'Todas' },
  ...ITEM_KINDS.map((kind) => ({ value: kind, label: ITEM_KIND_LABELS[kind] })),
];

const STATUS_FILTER_ITEMS = [
  { value: ALL, label: 'Todos' },
  { value: 'active', label: 'Publicados' },
  { value: 'draft', label: 'Rascunhos' },
];

type MarginVariant = 'default' | 'secondary' | 'destructive';

interface MarginInfo {
  pct: number | null;
  label: string;
  variant: MarginVariant;
}

const getMarginInfo = (product: Product): MarginInfo => {
  const basis = product.theoreticalCost ?? product.costPrice;
  if (typeof basis !== 'number' || !Number.isFinite(basis) || basis <= 0) {
    return { pct: null, label: 'Sem custo', variant: 'destructive' };
  }
  if (
    typeof product.salePrice !== 'number' ||
    !Number.isFinite(product.salePrice) ||
    product.salePrice <= 0
  ) {
    return { pct: null, label: 'N/A', variant: 'destructive' };
  }

  let pct: number;
  if (product.marginPct !== undefined && Number.isFinite(product.marginPct)) {
    pct = product.marginPct;
  } else if (product.margin !== undefined && Number.isFinite(product.margin)) {
    pct = (product.margin / product.salePrice) * 100;
  } else {
    pct = ((product.salePrice - basis) / product.salePrice) * 100;
  }
  if (!Number.isFinite(pct)) {
    return { pct: null, label: 'Sem custo', variant: 'destructive' };
  }

  const variant: MarginVariant =
    pct >= 40 ? 'default' : pct >= 20 ? 'secondary' : 'destructive';
  return { pct, label: formatPercent(pct, 0), variant };
};

export default function ProductsPage() {
  const { data: products = [], isLoading } = useProducts();
  const { data: items = [] } = useItems({ permission: 'sell' });
  const { data: categories = [] } = useCategories();
  const deleteProduct = useDeleteProduct();
  const updateProduct = useUpdateProduct();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const { data: editingProduct } = useProduct(editingId ?? '');
  const [fichaTecnicaId, setFichaTecnicaId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<string>(ALL);
  const [statusFilter, setStatusFilter] = useState<string>(ALL);

  const itemById = new Map<string, ItemView>(
    ((items ?? []) as ItemView[]).map((item) => [item.id, item]),
  );

  const enriched = ((products ?? []) as Product[]).map((product: Product) => {
    const meta = itemById.get(product.id);
    return {
      product,
      kind: (product.kind ?? meta?.kind ?? null) as ItemKind | null,
      storageSector: meta?.storageSector ?? product.storageSector ?? null,
      inventoryFrequency:
        meta?.inventoryFrequency ?? product.inventoryFrequency ?? null,
    };
  });

  const filtered = enriched.filter(({ product, kind }) => {
    if (activeCategory !== ALL && product.categoryId !== activeCategory) {
      return false;
    }
    if (kindFilter !== ALL && kind !== (kindFilter as ItemKind)) {
      return false;
    }
    if (statusFilter === 'active' && !product.isActive) return false;
    if (statusFilter === 'draft' && product.isActive) return false;
    return true;
  });

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Produtos</h1>
        <Button
          onClick={() => {
            setEditingId(null);
            setDialogOpen(true);
          }}
        >
          Novo Produto
        </Button>
      </div>

      <Tabs value={activeCategory} onValueChange={setActiveCategory} className="mb-4">
        <TabsList>
          <TabsTrigger value="all">Todos</TabsTrigger>
          {categories.map((c: Category) => (
            <TabsTrigger key={c.id} value={c.id}>
              {c.name}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-52 space-y-1">
          <Label htmlFor="products-kind-filter">Filtrar por classificação</Label>
          <Select
            items={KIND_FILTER_ITEMS}
            value={kindFilter}
            onValueChange={(value) => setKindFilter((value as string) ?? ALL)}
          >
            <SelectTrigger
              id="products-kind-filter"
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
        <div className="w-52 space-y-1">
          <Label htmlFor="products-status-filter">Filtrar por status</Label>
          <Select
            items={STATUS_FILTER_ITEMS}
            value={statusFilter}
            onValueChange={(value) => setStatusFilter((value as string) ?? ALL)}
          >
            <SelectTrigger
              id="products-status-filter"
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
      ) : filtered.length === 0 ? (
        <p className="text-gray-500">Nenhum produto encontrado.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(
            ({ product, kind, storageSector, inventoryFrequency }) => {
              const margin = getMarginInfo(product);
              return (
            <Card key={product.id} className="relative">
              <CardHeader className="pb-2">
                <div className="flex justify-between items-start">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    {product.name}
                    {!product.isActive ? (
                      <Badge variant="secondary">Rascunho</Badge>
                    ) : null}
                    {kind ? (
                      <Badge variant="outline">{itemKindLabel(kind)}</Badge>
                    ) : null}
                    <TestRecordBadge values={[product.name]} />
                  </CardTitle>
                  <Badge variant={margin.variant}>{margin.label}</Badge>
                </div>
                {product.description && (
                  <p className="text-xs text-gray-500">{product.description}</p>
                )}
              </CardHeader>
              <CardContent>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-500">
                    Custo médio em estoque: {formatBRL(product.costPrice)}
                  </span>
                  <span className="font-semibold">
                    Venda: {formatBRL(product.salePrice)}
                  </span>
                </div>
                {product.theoreticalCost !== undefined && (
                  <div className="text-sm text-gray-500 mb-1">
                    Custo teórico: {formatBRL(product.theoreticalCost)}
                  </div>
                )}
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500 mb-3">
                  <span>Setor: {storageSector || '—'}</span>
                  <span>
                    Frequência: {inventoryFrequencyLabel(inventoryFrequency)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!product.isActive ? (
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        updateProduct.mutate({ id: product.id, isActive: true })
                      }
                      disabled={updateProduct.isPending}
                    >
                      Publicar no cardápio
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setFichaTecnicaId(product.id)}
                  >
                    Ficha Técnica
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingId(product.id);
                      setDialogOpen(true);
                    }}
                  >
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => deleteProduct.mutate(product.id)}
                  >
                    x
                  </Button>
                </div>
              </CardContent>
            </Card>
              );
            },
          )}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <ProductForm
            key={editingId ?? 'new'}
            product={editingId ? (editingProduct as Product ?? null) : null}
            onSuccess={() => { setDialogOpen(false); setEditingId(null); }}
          />
        </DialogContent>
      </Dialog>

      <FichaTecnicaModal
        productId={fichaTecnicaId}
        onClose={() => setFichaTecnicaId(null)}
      />
    </div>
  );
}
