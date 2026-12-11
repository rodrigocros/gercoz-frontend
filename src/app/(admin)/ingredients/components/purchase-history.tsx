'use client';
import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { format } from 'date-fns';
import type { Purchase } from '@/hooks/use-purchases';
import {
  filterPurchases,
  monthlySpend,
  spendBySupplier,
  unitPriceBySupplier,
  purchaseSummary,
} from './purchase-history-utils';
import { PRICE_COLORS, NO_SUPPLIER_LABEL } from './price-history-utils';

const MONTH_LABELS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const ALL = 'all';

const fmtBRL = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const fmtAxisBRL = (value: number) =>
  `R$ ${value.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;

interface Props {
  purchases: Purchase[];
  unit: string;
  onDelete: (id: string) => void;
}

export default function PurchaseHistory({ purchases, unit, onDelete }: Props) {
  const [year, setYear] = useState<string>(ALL);
  const [month, setMonth] = useState<string>(ALL);

  const years = useMemo(() => {
    const set = new Set<number>();
    purchases.forEach((p) => set.add(new Date(p.purchasedAt).getFullYear()));
    return Array.from(set).sort((a, b) => b - a);
  }, [purchases]);

  const filtered = useMemo(
    () =>
      filterPurchases(
        purchases,
        year === ALL ? undefined : Number(year),
        month === ALL ? undefined : Number(month) - 1,
      ),
    [purchases, year, month],
  );

  const summary = useMemo(() => purchaseSummary(filtered), [filtered]);
  const monthly = useMemo(() => monthlySpend(filtered), [filtered]);
  const bySupplier = useMemo(() => spendBySupplier(filtered), [filtered]);
  const unitPriceData = useMemo(() => unitPriceBySupplier(filtered), [filtered]);

  const suppliers = useMemo(() => {
    const set = new Set<string>();
    filtered.forEach((p) => set.add(p.supplier?.name ?? NO_SUPPLIER_LABEL));
    return Array.from(set);
  }, [filtered]);

  const tableRows = useMemo(
    () =>
      [...filtered].sort(
        (a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime(),
      ),
    [filtered],
  );

  if (purchases.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Histórico de Compras</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500 text-sm">Nenhuma compra registrada.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Histórico de Compras</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex gap-3 mb-4">
          <Select
            items={[
              { label: 'Todos', value: ALL },
              ...years.map((y) => ({ label: String(y), value: String(y) })),
            ]}
            value={year}
            onValueChange={(v) => setYear((v as string) ?? ALL)}
          >
            <SelectTrigger aria-label="Ano">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todos</SelectItem>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            items={[
              { label: 'Todos', value: ALL },
              ...MONTH_LABELS.map((m, i) => ({
                label: m,
                value: String(i + 1),
              })),
            ]}
            value={month}
            onValueChange={(v) => setMonth((v as string) ?? ALL)}
          >
            <SelectTrigger aria-label="Mês">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todos</SelectItem>
              {MONTH_LABELS.map((m, i) => (
                <SelectItem key={i + 1} value={String(i + 1)}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {filtered.length === 0 ? (
          <p className="text-gray-500 text-sm">Sem compras no período.</p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-4 mb-4">
              <Card size="sm">
                <CardHeader>
                  <CardTitle className="text-xs text-muted-foreground">
                    Total gasto
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-lg font-semibold">{fmtBRL(summary.total)}</p>
                </CardContent>
              </Card>
              <Card size="sm">
                <CardHeader>
                  <CardTitle className="text-xs text-muted-foreground">
                    Nº de compras
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-lg font-semibold">{summary.count}</p>
                </CardContent>
              </Card>
              <Card size="sm">
                <CardHeader>
                  <CardTitle className="text-xs text-muted-foreground">
                    Ticket médio
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-lg font-semibold">{fmtBRL(summary.average)}</p>
                </CardContent>
              </Card>
            </div>

            <div className="mb-4">
              <p className="text-sm font-medium mb-2">Gasto por mês</p>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis
                    tickFormatter={(v) => fmtAxisBRL(v)}
                    tick={{ fontSize: 11 }}
                    width={60}
                  />
                  <Tooltip
                    formatter={(value) => [
                      fmtBRL(Number(value)),
                      'Gasto',
                    ]}
                  />
                  <Bar dataKey="total" name="Gasto" fill="#2563eb" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mb-4">
              <p className="text-sm font-medium mb-2">Gasto por fornecedor</p>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={bySupplier}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis
                    tickFormatter={(v) => fmtAxisBRL(v)}
                    tick={{ fontSize: 11 }}
                    width={60}
                  />
                  <Tooltip
                    formatter={(value) => [
                      fmtBRL(Number(value)),
                      'Gasto',
                    ]}
                  />
                  <Bar dataKey="total" name="Gasto" fill="#16a34a" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mb-4">
              <p className="text-sm font-medium mb-2">Preço unitário por fornecedor</p>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={unitPriceData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis
                    tickFormatter={(v) => fmtAxisBRL(v)}
                    tick={{ fontSize: 11 }}
                    width={60}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      fmtBRL(Number(value)),
                      name ?? 'Preço',
                    ]}
                  />
                  <Legend />
                  {suppliers.map((supplier, i) => (
                    <Line
                      key={supplier}
                      type="monotone"
                      dataKey={supplier}
                      name={supplier}
                      stroke={PRICE_COLORS[i % PRICE_COLORS.length]}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead>Quantidade</TableHead>
                  <TableHead>Unitário</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Observação</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {tableRows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      {format(new Date(p.purchasedAt), 'dd/MM/yyyy')}
                    </TableCell>
                    <TableCell>{p.supplier?.name ?? NO_SUPPLIER_LABEL}</TableCell>
                    <TableCell>
                      {p.quantity} {p.unit || unit}
                    </TableCell>
                    <TableCell>{fmtBRL(p.unitPrice)}</TableCell>
                    <TableCell>{fmtBRL(p.totalValue)}</TableCell>
                    <TableCell>{p.notes ?? '—'}</TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => onDelete(p.id)}
                      >
                        Estornar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
    </Card>
  );
}
