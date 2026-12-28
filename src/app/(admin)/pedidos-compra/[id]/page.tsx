'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  useApprovePurchaseOrder,
  useCancelPurchaseOrder,
  useClosePurchaseOrder,
  usePurchaseOrder,
  useRejectPurchaseOrder,
} from '@/hooks/use-purchase-orders';
import { useAuth } from '@/contexts/auth-context';
import { extractApiError } from '@/lib/api-error';
import { PURCHASE_ORDER_STATUS_LABELS } from '@/lib/purchase-orders';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { formatBRL, formatQuantity } from '@/lib/number';
import type { Unit } from '@/types/technical-sheet';
import ReceiveDialog from '../components/receive-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export default function PedidoCompraDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data: order, isLoading, error } = usePurchaseOrder(id);

  const approve = useApprovePurchaseOrder();
  const reject = useRejectPurchaseOrder();
  const cancel = useCancelPurchaseOrder();
  const close = useClosePurchaseOrder();

  const [actionError, setActionError] = useState<string | null>(null);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);

  if (isLoading) {
    return <p className="p-6 text-muted-foreground">Carregando...</p>;
  }

  if (error || !order) {
    return (
      <div className="p-6">
        <p role="alert" className="text-sm text-destructive">
          {error ? extractApiError(error) : 'Pedido não encontrado'}
        </p>
      </div>
    );
  }

  const role = user?.role ?? '';
  const isAdmin = role === 'ADMIN';
  const isAdminOrChef = isAdmin || role === 'CHEF';
  const canManage = ['ADMIN', 'CHEF', 'COOK'].includes(role);

  const isPendingApproval = order.status === 'PENDING_APPROVAL';
  const canCancel =
    isPendingApproval ||
    (order.status === 'APPROVED' && order.receipts.length === 0);
  const canReceive =
    order.status === 'APPROVED' || order.status === 'PARTIALLY_RECEIVED';
  const canClose = order.status === 'PARTIALLY_RECEIVED' && isAdminOrChef;

  const handleApprove = async () => {
    setActionError(null);
    try {
      await approve.mutateAsync(order.id);
    } catch (err) {
      setActionError(extractApiError(err));
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) return;
    setActionError(null);
    try {
      await reject.mutateAsync({
        id: order.id,
        reason: rejectReason.trim(),
      });
      setRejectOpen(false);
    } catch (err) {
      setActionError(extractApiError(err));
    }
  };

  const handleCancel = async () => {
    setActionError(null);
    try {
      await cancel.mutateAsync(order.id);
      setCancelOpen(false);
    } catch (err) {
      setActionError(extractApiError(err));
    }
  };

  const handleClosePending = async () => {
    setActionError(null);
    try {
      await close.mutateAsync(order.id);
      setCloseOpen(false);
    } catch (err) {
      setActionError(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold">Pedido #{order.number}</h1>
            <Badge variant="secondary">
              {PURCHASE_ORDER_STATUS_LABELS[order.status]}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {order.supplier.name}
          </p>
          <p className="text-xs text-muted-foreground">
            Solicitado por {order.requestedByName} em{' '}
            {formatDateTime(order.requestedAt)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {isAdmin && isPendingApproval ? (
            <>
              <Button type="button" onClick={handleApprove}>
                Aprovar
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  setRejectReason('');
                  setRejectOpen(true);
                }}
              >
                Reprovar
              </Button>
            </>
          ) : null}

          {canManage && isPendingApproval ? (
            <Link
              href={`/pedidos-compra/${order.id}/editar`}
              className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-accent"
            >
              Editar
            </Link>
          ) : null}

          {canManage && canCancel ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelOpen(true)}
            >
              Cancelar
            </Button>
          ) : null}

          {canManage && canReceive ? (
            <Button type="button" onClick={() => setReceiveOpen(true)}>
              Receber
            </Button>
          ) : null}

          {canClose ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setCloseOpen(true)}
            >
              Encerrar pendência
            </Button>
          ) : null}
        </div>
      </div>

      {actionError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {actionError}
        </p>
      ) : null}

      {order.status === 'REJECTED' && order.rejectionReason ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
          <p className="font-medium text-destructive">Pedido reprovado</p>
          <p className="mt-1">{order.rejectionReason}</p>
        </div>
      ) : null}

      {order.hasDivergence ? (
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          Há pendências ou divergências neste pedido.
        </p>
      ) : null}

      <div className="grid gap-2 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs text-muted-foreground">Previsão de entrega</p>
          <p className="font-medium">
            {formatDate(order.expectedDeliveryAt)}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Aprovado por</p>
          <p className="font-medium">
            {order.approvedByName ?? '—'}
            {order.approvedAt ? ` em ${formatDateTime(order.approvedAt)}` : ''}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Observações</p>
          <p className="font-medium">{order.notes || '—'}</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Insumo</TableHead>
              <TableHead>Unidade</TableHead>
              <TableHead>Pedido</TableHead>
              <TableHead>Recebido</TableHead>
              <TableHead>Pendente</TableHead>
              <TableHead>Excesso</TableHead>
              <TableHead>Preço estimado</TableHead>
              <TableHead>Último preço da NF</TableHead>
              <TableHead>Situação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {order.items.map((item) => {
              const unit = item.unit as Unit;
              return (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    {item.ingredientName}
                  </TableCell>
                  <TableCell>{item.unit}</TableCell>
                  <TableCell>{formatQuantity(item.quantity, unit)}</TableCell>
                  <TableCell>
                    {formatQuantity(item.receivedQuantity, unit)}
                  </TableCell>
                  <TableCell>
                    {formatQuantity(item.pendingQuantity, unit)}
                  </TableCell>
                  <TableCell>
                    {formatQuantity(item.overReceivedQuantity, unit)}
                  </TableCell>
                  <TableCell>{formatBRL(item.estimatedUnitPrice)}</TableCell>
                  <TableCell>{formatBRL(item.lastInvoiceUnitPrice)}</TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1">
                      {item.priceDivergent ? (
                        <Badge variant="destructive">Divergente</Badge>
                      ) : null}
                      {item.pendingQuantity > 0 ? (
                        <Badge variant="secondary">Pendente</Badge>
                      ) : null}
                      {!item.priceDivergent && item.pendingQuantity <= 0
                        ? '—'
                        : null}
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {order.receipts.length > 0 ? (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Recebimentos</h2>
          {order.receipts.map((receipt) => (
            <div
              key={receipt.id}
              className="space-y-2 rounded-lg border border-border p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">
                    Nota {receipt.invoiceNumber ?? 'sem número'}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    <span>{formatDate(receipt.purchasedAt)}</span> ·{' '}
                    <span>{`Recebido por ${receipt.receivedByName}`}</span>
                  </p>
                </div>
                {isAdminOrChef ? (
                  <Link
                    href="/ingredients/notas"
                    className="text-sm font-medium text-primary underline underline-offset-4"
                  >
                    Ver nota
                  </Link>
                ) : null}
              </div>
              <ul className="space-y-1 text-sm">
                {receipt.items.map((item) => {
                  const orderItem = order.items.find(
                    (orderItem) => orderItem.id === item.orderItemId,
                  );
                  const unit = (orderItem?.unit ?? 'UN') as Unit;
                  return (
                    <li key={item.orderItemId}>
                      {orderItem?.ingredientName ?? 'Insumo'}:{' '}
                      {formatQuantity(item.quantity, unit)} ×{' '}
                      {formatBRL(item.invoiceUnitPrice)}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ) : null}

      <ReceiveDialog
        order={order}
        open={receiveOpen}
        onOpenChange={setReceiveOpen}
      />

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogTitle>Reprovar pedido</DialogTitle>
          <div className="space-y-2">
            <Label htmlFor="reject-reason">Motivo da reprovação</Label>
            <textarea
              id="reject-reason"
              className="min-h-24 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRejectOpen(false)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!rejectReason.trim()}
              onClick={handleReject}
            >
              Confirmar reprovação
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogTitle>Cancelar pedido</DialogTitle>
          <p className="text-sm">
            Tem certeza que deseja cancelar este pedido de compra?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelOpen(false)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleCancel}
            >
              Confirmar cancelamento
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
        <DialogContent>
          <DialogTitle>Encerrar pendência</DialogTitle>
          <p className="text-sm">
            Confirma o encerramento do pedido com as quantidades já recebidas?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCloseOpen(false)}
            >
              Voltar
            </Button>
            <Button type="button" onClick={handleClosePending}>
              Confirmar encerramento
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
