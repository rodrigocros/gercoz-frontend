'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useDeviations } from '@/hooks/use-deviations';
import { useProductionOrders } from '@/hooks/use-production';
import type { DeviationStatus, Severity } from '@/types/deviation';
import {
  deviationStatusLabel,
  deviationStatusVariant,
  effectiveDueAt,
  isDeviationOverdue,
  severityLabel,
  severityVariant,
} from '@/lib/deviation';
import { formatDateTime } from '@/lib/datetime';
import { extractApiError } from '@/lib/api-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import OpenDeviationDialog from './components/open-deviation-dialog';

const STATUS_ITEMS: { label: string; value: DeviationStatus | '' }[] = [
  { label: 'Todos', value: '' },
  { label: 'Aberto', value: 'OPEN' },
  { label: 'Contido', value: 'CONTAINED' },
  { label: 'Em tratamento', value: 'IN_TREATMENT' },
  { label: 'Em verificação', value: 'IN_VERIFICATION' },
  { label: 'Encerrado', value: 'CLOSED' },
];

const SEVERITY_ITEMS: { label: string; value: Severity | '' }[] = [
  { label: 'Todos', value: '' },
  { label: 'Baixa', value: 'LOW' },
  { label: 'Média', value: 'MEDIUM' },
  { label: 'Alta', value: 'HIGH' },
  { label: 'Crítica', value: 'CRITICAL' },
];

function DesviosContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const orderIdParam = searchParams.get('orderId') ?? undefined;
  const [status, setStatus] = useState<DeviationStatus | ''>('');
  const [severity, setSeverity] = useState<Severity | ''>('');
  const [orderId, setOrderId] = useState<string | undefined>(orderIdParam);
  const [open, setOpen] = useState(searchParams.get('novo') === '1');

  const { data: orders = [] } = useProductionOrders({});
  const { data: deviations = [], isLoading, error } = useDeviations({
    status: status || undefined,
    severity: severity || undefined,
    orderId: orderId || undefined,
  });

  const orderOptions = [
    { label: 'Todos', value: '' },
    ...orders.map((order) => ({ label: order.code, value: order.id })),
  ];

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Desvios</h1>
          <p className="text-sm text-gray-500">
            Não conformidades e ações corretivas
          </p>
        </div>
        <Button className="h-11" onClick={() => setOpen(true)}>
          Abrir desvio
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="w-full space-y-2 sm:w-48">
          <Label htmlFor="filter-status">Estado</Label>
          <Select
            items={STATUS_ITEMS}
            value={status || null}
            onValueChange={(value) =>
              setStatus((value as DeviationStatus) ?? '')
            }
          >
            <SelectTrigger id="filter-status" className="h-11 w-full">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-full space-y-2 sm:w-48">
          <Label htmlFor="filter-severity">Gravidade</Label>
          <Select
            items={SEVERITY_ITEMS}
            value={severity || null}
            onValueChange={(value) => setSeverity((value as Severity) ?? '')}
          >
            <SelectTrigger id="filter-severity" className="h-11 w-full">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              {SEVERITY_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-full space-y-2 sm:w-48">
          <Label htmlFor="filter-order">Lote</Label>
          <Select
            items={orderOptions}
            value={orderId || null}
            onValueChange={(value) => setOrderId(value ?? undefined)}
          >
            <SelectTrigger id="filter-order" className="h-11 w-full">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              {orderOptions.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando...</p>
      ) : error ? (
        <p className="text-destructive">{extractApiError(error)}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Código</TableHead>
              <TableHead scope="col">Requisito</TableHead>
              <TableHead scope="col">Gravidade</TableHead>
              <TableHead scope="col">Estado</TableHead>
              <TableHead scope="col">Responsável</TableHead>
              <TableHead scope="col">Prazo</TableHead>
              <TableHead scope="col">Lote</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {deviations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground">
                  Nenhum desvio encontrado
                </TableCell>
              </TableRow>
            ) : (
              deviations.map((deviation) => (
                <TableRow key={deviation.id}>
                  <TableCell className="font-medium">
                    <Link
                      href={`/desvios/${deviation.id}`}
                      className="text-primary hover:underline"
                    >
                      {deviation.code}
                    </Link>
                  </TableCell>
                  <TableCell>{deviation.requirement}</TableCell>
                  <TableCell>
                    <Badge variant={severityVariant(deviation.severity)}>
                      {severityLabel(deviation.severity)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={deviationStatusVariant(deviation.status)}>
                      {deviationStatusLabel(deviation.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>{deviation.responsible ?? '—'}</TableCell>
                  <TableCell>
                    <span>{formatDateTime(effectiveDueAt(deviation))}</span>
                    {isDeviationOverdue(deviation) ? (
                      <Badge variant="destructive" className="ml-2">
                        Atrasado
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell>{deviation.order?.code ?? '—'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      )}

      <OpenDeviationDialog
        open={open}
        onOpenChange={setOpen}
        orders={orders}
        defaultOrderId={orderId}
        onCreated={(id) => router.push(`/desvios/${id}`)}
      />
    </div>
  );
}

export default function DesviosPage() {
  return (
    <Suspense fallback={<p className="p-6 text-gray-500">Carregando...</p>}>
      <DesviosContent />
    </Suspense>
  );
}
