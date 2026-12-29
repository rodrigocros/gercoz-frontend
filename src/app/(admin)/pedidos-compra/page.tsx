'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePurchaseOrders } from '@/hooks/use-purchase-orders';
import type { PurchaseOrderListItem } from '@/hooks/use-purchase-orders';
import {
  PURCHASE_ORDER_STATUS_LABELS,
  PURCHASE_ORDER_STATUS_OPTIONS,
  type PurchaseOrderStatus,
} from '@/lib/purchase-orders';
import { extractApiError } from '@/lib/api-error';
import { formatDate } from '@/lib/datetime';
import { formatBRL } from '@/lib/number';
import { Badge } from '@/components/ui/badge';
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

const ALL_STATUS = 'ALL';

const FILTER_ITEMS = [
  { value: ALL_STATUS, label: 'Todos' },
  ...PURCHASE_ORDER_STATUS_OPTIONS,
];

const statusVariant = (
  status: PurchaseOrderStatus,
): 'default' | 'secondary' | 'destructive' | 'outline' => {
  switch (status) {
    case 'APPROVED':
    case 'RECEIVED':
      return 'default';
    case 'REJECTED':
      return 'destructive';
    case 'CLOSED_WITH_PENDING':
      return 'outline';
    default:
      return 'secondary';
  }
};

export default function PedidosCompraPage() {
  const [status, setStatus] = useState<PurchaseOrderStatus | ''>('');
  const { data: orders = [], isLoading, error } = usePurchaseOrders(
    status ? { status } : undefined,
  );

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Pedidos de compra</h1>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-56 space-y-1">
            <Label htmlFor="purchase-order-status-filter">
              Filtrar por status
            </Label>
            <Select
              items={FILTER_ITEMS}
              value={status || ALL_STATUS}
              onValueChange={(value) =>
                setStatus(
                  value === ALL_STATUS
                    ? ''
                    : ((value as PurchaseOrderStatus) ?? ''),
                )
              }
            >
              <SelectTrigger
                id="purchase-order-status-filter"
                aria-label="Filtrar por status"
                className="h-11 w-full"
              >
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                {FILTER_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Link
            href="/pedidos-compra/novo"
            className="inline-flex h-11 items-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
          >
            Novo pedido
          </Link>
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando...</p>
      ) : error ? (
        <p role="alert" className="text-sm text-destructive">
          {extractApiError(error)}
        </p>
      ) : orders.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum pedido de compra encontrado.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pedido</TableHead>
                <TableHead>Fornecedor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Previsão de entrega</TableHead>
                <TableHead>Itens</TableHead>
                <TableHead>Pendência</TableHead>
                <TableHead>Total estimado</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order: PurchaseOrderListItem) => (
                <TableRow key={order.id}>
                  <TableCell className="font-medium">
                    #{order.number}
                  </TableCell>
                  <TableCell>{order.supplier.name}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(order.status)}>
                      {PURCHASE_ORDER_STATUS_LABELS[order.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatDate(order.expectedDeliveryAt)}</TableCell>
                  <TableCell>{order.itemsCount}</TableCell>
                  <TableCell>
                    {order.hasDivergence ? (
                      <Badge variant="destructive">Divergente</Badge>
                    ) : order.pendingCount > 0 ? (
                      <Badge variant="secondary">Pendente</Badge>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell>{formatBRL(order.estimatedTotal)}</TableCell>
                  <TableCell>
                    <Link
                      href={`/pedidos-compra/${order.id}`}
                      className="text-sm font-medium text-primary underline underline-offset-4"
                    >
                      Ver
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
