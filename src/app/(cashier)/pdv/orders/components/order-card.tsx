'use client';
import { useState } from 'react';
import {
  useAddOrderItem,
  useCancelOrder,
  useRemoveOrderItem,
  useUpdateOrderStatus,
} from '@/hooks/use-orders';
import type { Order, OrderItem } from '@/hooks/use-orders';
import { useMenu } from '@/hooks/use-menu';
import type { MenuItem } from '@/hooks/use-menu';
import { useAuth } from '@/contexts/auth-context';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDistanceToNow } from 'date-fns';
import { formatBRL, formatQuantity } from '@/lib/number';
import { extractApiError } from '@/lib/api-error';
import {
  formatQuantityInput,
  roundQuantity,
  SEM_SALDO_MESSAGE,
  validateSaleQuantity,
} from '@/lib/sale-quantity';
import { ptBR } from 'date-fns/locale';

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive'; className?: string }> = {
  PENDING: { label: 'Pendente', variant: 'secondary' },
  PREPARING: { label: 'Preparando', variant: 'default', className: 'bg-yellow-500' },
  READY: { label: 'Pronto', variant: 'default', className: 'bg-green-500' },
  DELIVERED: { label: 'Entregue', variant: 'default', className: 'bg-blue-500' },
  CANCELLED: { label: 'Cancelado', variant: 'destructive' },
};

interface Props {
  order: Order;
}

const initialQuantityFor = (item: MenuItem): string => {
  const available = roundQuantity(Number(item.stock ?? 0));
  const initial =
    item.unit === 'UN' ? 1 : roundQuantity(Math.min(1, available));
  return formatQuantityInput(initial > 0 ? initial : 0);
};

export default function OrderCard({ order }: Props) {
  const { user } = useAuth();
  const canManage =
    !user || user.role === 'ADMIN' || user.role === 'CASHIER';
  const updateStatus = useUpdateOrderStatus();
  const cancelOrder = useCancelOrder();
  const addItem = useAddOrderItem();
  const removeItem = useRemoveOrderItem();
  const { data: menu = [] } = useMenu();

  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [quantityInput, setQuantityInput] = useState('1');
  const [notesInput, setNotesInput] = useState('');
  const [stockWarning, setStockWarning] = useState<string | null>(null);

  const cfg = statusConfig[order.status] ?? { label: order.status, variant: 'secondary' as const };
  const isPending = order.status === 'PENDING';
  const sellableMenu = (menu as MenuItem[]).filter(
    (item) =>
      item.isActive && item.canSell !== false && Number(item.stock ?? 0) > 0,
  );
  const selectedItem = sellableMenu.find((i) => i.id === selectedItemId);

  const handleCancel = async () => {
    if (
      typeof window !== 'undefined' &&
      typeof window.confirm === 'function' &&
      !window.confirm(`Cancelar o pedido #${order.orderNumber}?`)
    ) {
      return;
    }
    setActionError(null);
    setStockWarning(null);
    try {
      await cancelOrder.mutateAsync({ id: order.id });
    } catch (err) {
      setActionError(extractApiError(err));
    }
  };

  const handleRemoveItem = async (item: OrderItem) => {
    setActionError(null);
    setStockWarning(null);
    try {
      await removeItem.mutateAsync({
        orderId: order.id,
        orderItemId: item.id,
      });
    } catch (err) {
      setActionError(extractApiError(err));
    }
  };

  const handleAddItem = async () => {
    setActionError(null);
    setStockWarning(null);
    if (!selectedItem) {
      setActionError('Selecione um item para adicionar');
      return;
    }
    const { quantity, error } = validateSaleQuantity(
      quantityInput,
      selectedItem.unit,
      Number(selectedItem.stock ?? 0),
    );
    if (error || quantity === undefined) {
      if (error === SEM_SALDO_MESSAGE) setStockWarning(error);
      else setActionError(error ?? 'Quantidade inválida');
      return;
    }
    try {
      await addItem.mutateAsync({
        orderId: order.id,
        itemId: selectedItem.id,
        quantity,
        notes: notesInput.trim() ? notesInput.trim() : undefined,
      });
      setQuantityInput(initialQuantityFor(selectedItem));
      setNotesInput('');
    } catch (err) {
      setActionError(extractApiError(err));
    }
  };

  const handleDeliver = async () => {
    setActionError(null);
    setStockWarning(null);
    try {
      await updateStatus.mutateAsync({ id: order.id, status: 'DELIVERED' });
    } catch (err) {
      setActionError(extractApiError(err));
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex justify-between items-center">
          <span className="font-bold">#{order.orderNumber}</span>
          <Badge variant={cfg.variant} className={cfg.className}>
            {cfg.label}
          </Badge>
        </div>
        <div className="flex justify-between text-xs text-gray-500">
          <span>
            {order.type === 'MESA' ? `Mesa ${order.tableNumber}` : 'Balcão'}
          </span>
          <span>
            {formatDistanceToNow(new Date(order.createdAt), {
              addSuffix: true,
              locale: ptBR,
            })}
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <ul className="text-sm space-y-1 mb-3">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-2">
              <div className="min-w-0">
                <span className="font-medium">
                  {formatQuantity(item.quantity, item.unit ?? 'UN')} × {item.name}
                </span>
                {item.notes && (
                  <p className="text-xs text-gray-500 italic">{item.notes}</p>
                )}
              </div>
              <div className="flex shrink-0 items-start gap-2">
                <span className="text-gray-500">
                  {formatBRL(item.unitPrice * item.quantity)}
                </span>
                {isPending && canManage && (
                  <button
                    type="button"
                    aria-label={`Remover ${item.name}`}
                    onClick={() => handleRemoveItem(item)}
                    disabled={removeItem.isPending}
                    className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50"
                  >
                    remover
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
        <div className="flex justify-between font-semibold text-sm border-t pt-2">
          <span>Total</span>
          <span>{formatBRL(order.total)}</span>
        </div>

        {(actionError || stockWarning) && (
          <p
            role="alert"
            className="mt-2 rounded border border-red-200 bg-red-50 p-2 text-xs text-red-700"
          >
            {actionError ?? stockWarning}
          </p>
        )}

        {isPending && canManage && (
          <div className="mt-3 space-y-2 border-t pt-3">
            <p className="text-sm font-medium">Adicionar item</p>
            <select
              aria-label="Item para adicionar"
              value={selectedItemId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedItemId(nextId);
                const nextItem = sellableMenu.find((i) => i.id === nextId);
                setQuantityInput(nextItem ? initialQuantityFor(nextItem) : '1');
                setActionError(null);
                setStockWarning(null);
              }}
              className="h-8 w-full rounded-lg border bg-transparent px-2 text-sm"
            >
              <option value="">Selecione um item</option>
              {sellableMenu.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} — Saldo:{' '}
                  {formatQuantity(Number(item.stock ?? 0), item.unit)}
                </option>
              ))}
            </select>
            {selectedItem && (
              <p className="text-xs text-gray-500">
                Saldo disponível:{' '}
                {formatQuantity(
                  Number(selectedItem.stock ?? 0),
                  selectedItem.unit,
                )}{' '}
                ({selectedItem.unit})
              </p>
            )}
            <Input
              aria-label="Quantidade do item"
              inputMode="decimal"
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value)}
              placeholder="Quantidade (ex.: 1 ou 0,5)"
              className="h-8 text-sm"
            />
            <Input
              aria-label="Observações do item"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Observações (opcional)"
              className="h-8 text-sm"
            />
            <Button
              size="sm"
              className="w-full"
              onClick={handleAddItem}
              disabled={addItem.isPending}
            >
              Adicionar item
            </Button>
          </div>
        )}

        {isPending && canManage && (
          <Button
            size="sm"
            variant="destructive"
            className="w-full mt-2"
            onClick={handleCancel}
            disabled={
              cancelOrder.isPending ||
              removeItem.isPending ||
              addItem.isPending
            }
          >
            Cancelar pedido
          </Button>
        )}

        {order.status === 'READY' && (
          <Button
            size="sm"
            className="w-full mt-3 bg-blue-600 hover:bg-blue-700"
            onClick={handleDeliver}
            disabled={updateStatus.isPending}
          >
            Marcar Entregue
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
