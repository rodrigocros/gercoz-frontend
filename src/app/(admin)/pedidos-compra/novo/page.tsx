'use client';

import PurchaseOrderForm from '../components/purchase-order-form';

export default function NovoPedidoCompraPage() {
  return (
    <div className="p-6">
      <h1 className="mb-4 text-2xl font-bold">Novo pedido de compra</h1>
      <PurchaseOrderForm />
    </div>
  );
}
