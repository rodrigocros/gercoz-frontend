'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  useExportProductionOrderCsv,
  useProductionOrders,
} from '@/hooks/use-production';
import type { ProductionStatus } from '@/types/production';
import {
  productionStatusLabel,
  productionStatusVariant,
} from '@/lib/production';
import {
  dateInputToEndOfDayIso,
  dateInputToStartOfDayIso,
  formatDateTime,
} from '@/lib/datetime';
import { formatQuantity } from '@/lib/number';
import { extractApiError } from '@/lib/api-error';
import { Badge } from '@/components/ui/badge';
import TestRecordBadge from '@/components/test-record-badge';
import { Button } from '@/components/ui/button';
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

const STATUS_ITEMS: { label: string; value: ProductionStatus | '' }[] = [
  { label: 'Todos', value: '' },
  { label: 'Planejado', value: 'PLANNED' },
  { label: 'Em andamento', value: 'IN_PROGRESS' },
  { label: 'Fechado', value: 'CLOSED' },
  { label: 'Cancelado', value: 'CANCELLED' },
];

export default function ProducaoPage() {
  const router = useRouter();
  const [status, setStatus] = useState<ProductionStatus | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');

  const {
    data: orders = [],
    isLoading,
    error,
  } = useProductionOrders({
    status: status || undefined,
    from: dateInputToStartOfDayIso(from),
    to: dateInputToEndOfDayIso(to),
  });

  const exportCsv = useExportProductionOrderCsv();

  const term = search.trim().toLowerCase();
  const filtered = orders.filter((order) =>
    order.code.toLowerCase().includes(term),
  );

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Produção</h1>
          <p className="text-sm text-gray-500">Lotes e diário de produção</p>
        </div>
        <Button className="h-11" onClick={() => router.push('/producao/novo')}>
          Novo lote
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="w-48 space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select
            items={STATUS_ITEMS}
            value={status || null}
            onValueChange={(value) =>
              setStatus((value as ProductionStatus) ?? '')
            }
          >
            <SelectTrigger id="status" className="h-11 w-full">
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

        <div className="w-40 space-y-2">
          <Label htmlFor="from">De</Label>
          <Input
            id="from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="h-11"
          />
        </div>

        <div className="w-40 space-y-2">
          <Label htmlFor="to">Até</Label>
          <Input
            id="to"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="h-11"
          />
        </div>

        <div className="w-64 space-y-2">
          <Label htmlFor="search">Buscar por código</Label>
          <Input
            id="search"
            placeholder="Buscar por código"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11"
          />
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
              <TableHead>Código</TableHead>
              <TableHead>Ficha</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Planejado</TableHead>
              <TableHead>Realizado</TableHead>
              <TableHead>Criado em</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground">
                  Nenhum lote encontrado
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-medium">
                    <span className="flex items-center gap-2">
                      {order.code}
                      <TestRecordBadge values={[order.code]} />
                    </span>
                  </TableCell>
                  <TableCell>{order.sheet.code}</TableCell>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-1">
                      <Badge variant={productionStatusVariant(order.status)}>
                        {productionStatusLabel(order.status)}
                      </Badge>
                      {order.status === 'IN_PROGRESS' ? (
                        <Badge variant="outline">WIP</Badge>
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div>
                      {formatQuantity(
                        order.plannedWeight,
                        order.revision.yieldUnit,
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {order.plannedPortions ?? '—'} porções
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      {formatQuantity(
                        order.actualWeight,
                        order.revision.yieldUnit,
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {order.actualPortions ?? '—'} porções
                    </div>
                  </TableCell>
                  <TableCell>{formatDateTime(order.createdAt)}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-11"
                        aria-label={`Abrir ${order.code}`}
                        onClick={() => router.push(`/producao/${order.id}`)}
                      >
                        Abrir
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-11"
                        aria-label={`CSV ${order.code}`}
                        onClick={() =>
                          exportCsv.mutate({ id: order.id, code: order.code })
                        }
                      >
                        CSV
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
