'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  useDeletePurchaseInvoice,
  usePurchaseInvoices,
} from '@/hooks/use-purchase-invoices';
import type { PurchaseInvoice } from '@/hooks/use-purchase-invoices';
import { extractApiError } from '@/lib/api-error';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { formatBRL, formatQuantity } from '@/lib/number';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Unit } from '@/types/technical-sheet';
import InvoiceForm from './components/invoice-form';

export default function NotasDeCompraPage() {
  const { data: invoices = [], isLoading, error } = usePurchaseInvoices();
  const removeInvoice = useDeletePurchaseInvoice();
  const [formOpen, setFormOpen] = useState(false);
  const [removing, setRemoving] = useState<PurchaseInvoice | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const handleRemove = async () => {
    if (!removing) return;
    setRemoveError(null);
    try {
      await removeInvoice.mutateAsync(removing.id);
      setRemoving(null);
    } catch (err) {
      setRemoveError(extractApiError(err));
    }
  };

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Notas de compra</h1>
          <p className="text-sm text-muted-foreground">
            Compras com múltiplos itens, rateio de frete/impostos/desconto e
            entrada de estoque.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/ingredients"
            className="inline-flex h-11 items-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
          >
            Voltar para insumos
          </Link>
          <Button className="h-11" onClick={() => setFormOpen(true)}>
            Nova nota
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando...</p>
      ) : error ? (
        <p role="alert" className="text-sm text-destructive">
          {extractApiError(error)}
        </p>
      ) : invoices.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma nota de compra registrada.
        </p>
      ) : (
        <div className="space-y-3">
          {invoices.map((invoice) => (
            <article
              key={invoice.id}
              className="space-y-3 rounded-lg border border-border p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold">
                      {invoice.invoiceNumber
                        ? `Nota ${invoice.invoiceNumber}`
                        : 'Nota sem número'}
                    </h2>
                    <Badge variant="outline">
                      {invoice.supplier?.name ?? 'Fornecedor removido'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Compra em {formatDate(invoice.purchasedAt)} · Registrada em{' '}
                    {formatDateTime(invoice.createdAt)} · Frete{' '}
                    {formatBRL(invoice.freight)} · Impostos{' '}
                    {formatBRL(invoice.taxes)} · Desconto{' '}
                    {formatBRL(invoice.discount)}
                  </p>
                  {invoice.notes ? (
                    <p className="text-sm">{invoice.notes}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-base font-semibold">
                    {formatBRL(invoice.totalValue)}
                  </span>
                  <Button
                    variant="destructive"
                    className="h-11"
                    onClick={() => {
                      setRemoveError(null);
                      setRemoving(invoice);
                    }}
                  >
                    Excluir nota
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Insumo</TableHead>
                      <TableHead>Quantidade</TableHead>
                      <TableHead>Custo unitário</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Lote</TableHead>
                      <TableHead>Validade</TableHead>
                      <TableHead>Observação</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoice.purchases.map((purchase) => (
                      <TableRow key={purchase.id}>
                        <TableCell className="font-medium">
                          {purchase.ingredient?.name ?? 'Insumo removido'}
                        </TableCell>
                        <TableCell>
                          {formatQuantity(
                            purchase.quantity,
                            purchase.unit as Unit,
                          )}
                        </TableCell>
                        <TableCell>
                          {formatBRL(purchase.unitPrice)}
                        </TableCell>
                        <TableCell>{formatBRL(purchase.totalValue)}</TableCell>
                        <TableCell>{purchase.lot ?? '—'}</TableCell>
                        <TableCell>{formatDate(purchase.expiryDate)}</TableCell>
                        <TableCell>{purchase.notes ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
          <DialogTitle>Nova nota de compra</DialogTitle>
          <InvoiceForm onSuccess={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!removing}
        title="Excluir nota de compra?"
        description={
          removing
            ? `Excluir a nota de ${removing.supplier?.name ?? 'fornecedor'} e estornar o estoque dos itens. Se o estoque já tiver sido consumido, a exclusão será bloqueada.`
            : ''
        }
        confirmLabel="Excluir"
        error={removeError ?? undefined}
        confirmDisabled={removeInvoice.isPending}
        onConfirm={handleRemove}
        onOpenChange={(open) => {
          if (!open) {
            setRemoving(null);
            setRemoveError(null);
          }
        }}
      />
    </div>
  );
}
