export type PurchaseOrderStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PARTIALLY_RECEIVED'
  | 'RECEIVED'
  | 'CLOSED_WITH_PENDING'
  | 'REJECTED'
  | 'CANCELLED';

export const PURCHASE_ORDER_STATUS_LABELS: Record<
  PurchaseOrderStatus,
  string
> = {
  PENDING_APPROVAL: 'Aguardando aprovação',
  APPROVED: 'Aprovado',
  PARTIALLY_RECEIVED: 'Recebido parcialmente',
  RECEIVED: 'Recebido',
  CLOSED_WITH_PENDING: 'Encerrado com pendência',
  REJECTED: 'Reprovado',
  CANCELLED: 'Cancelado',
};

export const PURCHASE_ORDER_STATUS_OPTIONS = (
  Object.keys(PURCHASE_ORDER_STATUS_LABELS) as PurchaseOrderStatus[]
).map((value) => ({
  value,
  label: PURCHASE_ORDER_STATUS_LABELS[value],
}));
