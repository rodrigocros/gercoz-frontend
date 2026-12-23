'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  STOCK_MOVEMENT_TYPES,
  stockMovementLabel,
  useStockMovements,
} from '@/hooks/use-stock-movements';
import type { StockMovementType } from '@/hooks/use-stock-movements';
import { extractApiError } from '@/lib/api-error';
import {
  dateInputToEndOfDayIso,
  dateInputToStartOfDayIso,
  formatDateTime,
} from '@/lib/datetime';
import { formatQuantity } from '@/lib/number';
import IngredientSelect from '@/components/ingredient-select';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Unit } from '@/types/technical-sheet';

const TYPE_ITEMS = [
  { value: '', label: 'Todos' },
  ...STOCK_MOVEMENT_TYPES.map((type) => ({
    value: type.value,
    label: type.label,
  })),
];

export default function MovimentacoesDeEstoquePage() {
  const [ingredientId, setIngredientId] = useState('');
  const [type, setType] = useState<StockMovementType | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const filters = {
    ...(ingredientId ? { ingredientId } : {}),
    ...(type ? { type } : {}),
    from: dateInputToStartOfDayIso(from),
    to: dateInputToEndOfDayIso(to),
  };

  const { data: movements = [], isLoading, error } = useStockMovements(filters);

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Movimentações de estoque</h1>
          <p className="text-sm text-muted-foreground">
            Histórico de compras, consumos e estornos, com saldo antes e depois.
          </p>
        </div>
        <Link
          href="/ingredients"
          className="inline-flex h-11 items-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
        >
          Voltar para insumos
        </Link>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="w-64 space-y-2">
          <span className="text-sm font-medium">Insumo</span>
          <IngredientSelect
            value={ingredientId || null}
            onChange={(value) => setIngredientId(value)}
            ariaLabel="Filtrar por insumo"
          />
        </div>
        <div className="w-full space-y-2 sm:w-52">
          <Label htmlFor="movement-type">Tipo</Label>
          <Select
            items={TYPE_ITEMS}
            value={type || null}
            onValueChange={(value) =>
              setType((value as StockMovementType) ?? '')
            }
          >
            <SelectTrigger id="movement-type" className="h-11 w-full">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              {TYPE_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-full space-y-2 sm:w-40">
          <Label htmlFor="movement-from">De</Label>
          <Input
            id="movement-from"
            type="date"
            className="h-11"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </div>
        <div className="w-full space-y-2 sm:w-40">
          <Label htmlFor="movement-to">Até</Label>
          <Input
            id="movement-to"
            type="date"
            className="h-11"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando...</p>
      ) : error ? (
        <p role="alert" className="text-sm text-destructive">
          {extractApiError(error)}
        </p>
      ) : movements.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma movimentação encontrada para os filtros.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Insumo</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Quantidade</TableHead>
                <TableHead>Saldo antes</TableHead>
                <TableHead>Saldo depois</TableHead>
                <TableHead>Origem</TableHead>
                <TableHead>Usuário</TableHead>
                <TableHead>Observação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movements.map((movement) => {
                const unit = movement.unit as Unit;
                const invoice =
                  movement.purchaseInvoice ?? movement.purchase ?? null;
                const originParts = [
                  movement.productionOrder
                    ? `Lote ${movement.productionOrder.code}`
                    : null,
                  invoice
                    ? invoice.invoiceNumber
                      ? `Nota ${invoice.invoiceNumber}`
                      : 'Nota de compra'
                    : null,
                  movement.deviation
                    ? `Desvio ${movement.deviation.code}`
                    : null,
                ].filter(Boolean);
                return (
                  <TableRow key={movement.id}>
                    <TableCell>
                      {formatDateTime(movement.createdAt)}
                    </TableCell>
                    <TableCell className="font-medium">
                      {movement.ingredient?.name ?? 'Insumo removido'}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          movement.type === 'CONSUMPTION' ||
                          movement.type === 'PURCHASE_REVERSAL' ||
                          movement.type === 'LOSS'
                            ? 'secondary'
                            : 'default'
                        }
                      >
                        {stockMovementLabel(movement.type)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {formatQuantity(movement.quantity, unit)}
                    </TableCell>
                    <TableCell>
                      {formatQuantity(movement.balanceBefore, unit)}
                    </TableCell>
                    <TableCell>
                      {formatQuantity(movement.balanceAfter, unit)}
                    </TableCell>
                    <TableCell>
                      {originParts.length ? originParts.join(' · ') : '—'}
                    </TableCell>
                    <TableCell>{movement.user?.name ?? '—'}</TableCell>
                    <TableCell>{movement.notes ?? '—'}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
