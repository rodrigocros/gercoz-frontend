'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  useIngredients,
  useDeleteIngredient,
  useIngredientPriceHistory,
} from '@/hooks/use-ingredients';
import type { Ingredient } from '@/hooks/use-ingredients';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import IngredientForm from './components/ingredient-form';
import PurchaseForm from './components/purchase-form';
import PriceHistoryChart from './components/price-history-chart';
import PurchaseHistory from './components/purchase-history';
import StockManualDialog from './components/stock-manual-dialog';
import IngredientImportDialog from './components/ingredient-import-dialog';
import type { StockManualMode } from './components/stock-manual-dialog';
import { useIngredientPurchases, useDeletePurchase } from '@/hooks/use-purchases';
import TestRecordBadge from '@/components/test-record-badge';
import { formatBRL, formatQuantity } from '@/lib/number';
import type { Unit } from '@/types/technical-sheet';
import {
  deriveItemKind,
  inventoryFrequencyLabel,
  itemKindLabel,
} from '@/types/item';
import type { ItemPermission } from '@/types/item';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

type PermissionFilter = 'all' | ItemPermission;

const PERMISSION_FILTER_ITEMS: Array<{
  value: PermissionFilter;
  label: string;
}> = [
  { value: 'all', label: 'Todos' },
  { value: 'purchase', label: 'Comprado' },
  { value: 'ingredient', label: 'Ingrediente' },
];

function PriceHistoryDialogContent({
  ingredientId,
  ingredientName,
}: {
  ingredientId: string;
  ingredientName: string;
}) {
  const { data: history, isLoading } = useIngredientPriceHistory(ingredientId);

  if (isLoading) {
    return <p className="text-gray-500 text-sm p-4">Carregando...</p>;
  }

  return (
    <PriceHistoryChart
      history={history ?? []}
      ingredientName={ingredientName}
    />
  );
}

function PurchaseHistoryDialogContent({
  ingredientId,
  unit,
}: {
  ingredientId: string;
  unit: string;
}) {
  const { data: purchases, isLoading } = useIngredientPurchases(ingredientId);
  const deletePurchase = useDeletePurchase(ingredientId);

  if (isLoading) {
    return <p className="text-gray-500 text-sm p-4">Carregando...</p>;
  }

  return (
    <PurchaseHistory
      purchases={purchases ?? []}
      unit={unit}
      onDelete={(id) => deletePurchase.mutate(id)}
    />
  );
}

export default function IngredientsPage() {
  const [search, setSearch] = useState('');
  const [permissionFilter, setPermissionFilter] =
    useState<PermissionFilter>('all');
  const { data: ingredients = [], isLoading } = useIngredients();
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [historyFor, setHistoryFor] = useState<Ingredient | null>(null);
  const [purchaseFor, setPurchaseFor] = useState<Ingredient | null>(null);
  const [purchaseHistoryFor, setPurchaseHistoryFor] = useState<Ingredient | null>(null);
  const [manualStock, setManualStock] = useState<{
    ingredient: Ingredient;
    mode: StockManualMode;
  } | null>(null);
  const deleteIngredient = useDeleteIngredient();

  const term = search.toLowerCase();
  const filtered = ingredients.filter((i: Ingredient) => {
    const purchasable = i.canPurchase !== false;
    const asIngredient = i.canIngredient !== false;
    if (!purchasable && !asIngredient) return false;

    if (permissionFilter === 'purchase' && !i.canPurchase) return false;
    if (permissionFilter === 'ingredient' && !i.canIngredient) return false;

    return (
      i.name.toLowerCase().includes(term) ||
      (i.category ?? '').toLowerCase().includes(term) ||
      (i.categoryName ?? '').toLowerCase().includes(term) ||
      (i.code ?? '').toLowerCase().includes(term)
    );
  });

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Insumos</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/ingredients/notas"
            className="inline-flex h-11 items-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
          >
            Notas de compra
          </Link>
          <Link
            href="/ingredients/movimentacoes"
            className="inline-flex h-11 items-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
          >
            Movimentações
          </Link>
          <Input
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:w-48"
          />
          <div className="w-52 space-y-1">
            <Label htmlFor="ingredients-permission-filter">
              Filtrar por permissão
            </Label>
            <Select
              items={PERMISSION_FILTER_ITEMS}
              value={permissionFilter}
              onValueChange={(value) =>
                setPermissionFilter((value as PermissionFilter) ?? 'all')
              }
            >
              <SelectTrigger
                id="ingredients-permission-filter"
                aria-label="Filtrar por permissão"
                className="h-11 w-full"
              >
                <SelectValue placeholder="Todos" />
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
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            Importar CSV
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Novo Insumo
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-gray-500">Carregando...</p>
      ) : filtered.length === 0 ? (
        <p className="text-gray-500">Nenhum insumo encontrado.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Classificação</TableHead>
              <TableHead>Permissões</TableHead>
              <TableHead>Unidade</TableHead>
              <TableHead>Custo</TableHead>
              <TableHead>Estoque</TableHead>
              <TableHead>Mín.</TableHead>
              <TableHead>Fornecedor</TableHead>
              <TableHead>Setor</TableHead>
              <TableHead>Frequência</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((ing: Ingredient) => {
              const kind = ing.kind ?? deriveItemKind(ing);
              return (
              <TableRow key={ing.id}>
                <TableCell>{ing.code || '—'}</TableCell>
                <TableCell className="font-medium">
                  <span className="flex items-center gap-2">
                    {ing.name}
                    <TestRecordBadge values={[ing.name]} />
                  </span>
                </TableCell>
                <TableCell>
                  {ing.category || ing.categoryName || '—'}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{itemKindLabel(kind)}</Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {ing.canPurchase && (
                      <Badge variant="secondary">Comprado</Badge>
                    )}
                    {ing.canProduce && (
                      <Badge variant="secondary">Produzido</Badge>
                    )}
                    {ing.canIngredient && (
                      <Badge variant="secondary">Ingrediente</Badge>
                    )}
                    {ing.canSell && <Badge variant="secondary">Vendido</Badge>}
                  </div>
                </TableCell>
                <TableCell>{ing.unit}</TableCell>
                <TableCell>{formatBRL(ing.costPrice)}</TableCell>
                <TableCell>
                  <span className="flex items-center gap-2">
                    {formatQuantity(ing.stock, ing.unit as Unit)}
                    {ing.minStock > 0 && ing.stock <= ing.minStock && (
                      <Badge variant="destructive">Baixo</Badge>
                    )}
                  </span>
                </TableCell>
                <TableCell>{formatQuantity(ing.minStock, ing.unit as Unit)}</TableCell>
                <TableCell>{ing.supplier?.name || '—'}</TableCell>
                <TableCell>{ing.storageSector || '—'}</TableCell>
                <TableCell>
                  {inventoryFrequencyLabel(ing.inventoryFrequency)}
                </TableCell>
                <TableCell>
                  <Badge variant={ing.isActive ? 'default' : 'secondary'}>
                    {ing.isActive ? 'Ativo' : 'Inativo'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditing(ing);
                        setFormOpen(true);
                      }}
                    >
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setHistoryFor(ing)}
                    >
                      Histórico de Preço
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPurchaseFor(ing)}
                    >
                      Registrar Compra
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPurchaseHistoryFor(ing)}
                    >
                      Histórico de Compras
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setManualStock({ ingredient: ing, mode: 'adjustment' })
                      }
                    >
                      Ajustar inventário
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setManualStock({ ingredient: ing, mode: 'loss' })
                      }
                    >
                      Registrar perda
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => deleteIngredient.mutate(ing.id)}
                    >
                      Desativar
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <IngredientImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <IngredientForm
            ingredient={editing}
            onSuccess={() => setFormOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={!!historyFor} onOpenChange={(o) => !o && setHistoryFor(null)}>
        <DialogContent className="max-w-lg">
          {historyFor && (
            <PriceHistoryDialogContent
              ingredientId={historyFor.id}
              ingredientName={historyFor.name}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!purchaseFor} onOpenChange={(o) => !o && setPurchaseFor(null)}>
        <DialogContent className="max-w-lg">
          {purchaseFor && (
            <>
              <DialogTitle>Registrar Compra — {purchaseFor.name}</DialogTitle>
              <PurchaseForm
                ingredient={purchaseFor}
                onSuccess={() => setPurchaseFor(null)}
              />
            </>
          )}
        </DialogContent>
      </Dialog>

      <StockManualDialog
        ingredient={manualStock?.ingredient ?? null}
        mode={manualStock?.mode ?? 'adjustment'}
        onClose={() => setManualStock(null)}
      />

      <Dialog
        open={!!purchaseHistoryFor}
        onOpenChange={(o) => !o && setPurchaseHistoryFor(null)}
      >
        <DialogContent className="max-w-3xl">
          {purchaseHistoryFor && (
            <PurchaseHistoryDialogContent
              ingredientId={purchaseHistoryFor.id}
              unit={purchaseHistoryFor.unit}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
