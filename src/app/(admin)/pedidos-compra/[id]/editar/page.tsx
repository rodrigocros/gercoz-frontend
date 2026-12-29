'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { usePurchaseOrder } from '@/hooks/use-purchase-orders';
import PurchaseOrderForm from '../../components/purchase-order-form';

export default function EditarPedidoCompraPage() {
  const { id } = useParams<{ id: string }>();
  const { data: order, isLoading, error } = usePurchaseOrder(id);

  if (isLoading) {
    return <p className="p-6 text-muted-foreground">Carregando...</p>;
  }

  if (error || !order) {
    return (
      <div className="space-y-3 p-6">
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar o pedido.
        </p>
        <Link
          href="/pedidos-compra"
          className="text-sm font-medium text-primary underline underline-offset-4"
        >
          Voltar
        </Link>
      </div>
    );
  }

  if (order.status !== 'PENDING_APPROVAL') {
    return (
      <div className="space-y-3 p-6">
        <p className="text-sm">
          Só é possível editar pedido aguardando aprovação
        </p>
        <Link
          href={`/pedidos-compra/${order.id}`}
          className="text-sm font-medium text-primary underline underline-offset-4"
        >
          Voltar ao pedido
        </Link>
      </div>
    );
  }

  return (
    <div className="p-6">
      <h1 className="mb-4 text-2xl font-bold">
        Editar pedido de compra #{order.number}
      </h1>
      <PurchaseOrderForm order={order} />
    </div>
  );
}
