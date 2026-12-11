'use client';
import { useMemo, useState } from 'react';
import {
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { format } from 'date-fns';
import {
  filterPriceHistory,
  pivotBySupplier,
  PRICE_COLORS,
  NO_SUPPLIER_LABEL,
  type PriceHistoryPoint,
} from './price-history-utils';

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

const formatBRL = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const formatAxisBRL = (value: number) =>
  `R$ ${value.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;

interface Props {
  history: PriceHistoryPoint[];
  ingredientName: string;
}

export default function PriceHistoryChart({ history, ingredientName }: Props) {
  const [year, setYear] = useState<string>(ALL);
  const [month, setMonth] = useState<string>(ALL);

  const years = useMemo(() => {
    const set = new Set<number>();
    history.forEach((h) => set.add(new Date(h.changedAt).getFullYear()));
    return Array.from(set).sort((a, b) => b - a);
  }, [history]);

  const filtered = useMemo(
    () =>
      filterPriceHistory(
        history,
        year === ALL ? undefined : Number(year),
        month === ALL ? undefined : Number(month) - 1,
      ),
    [history, year, month],
  );

  const data = useMemo(() => pivotBySupplier(filtered), [filtered]);

  const suppliers = useMemo(() => {
    const set = new Set<string>();
    filtered.forEach((h) => set.add(h.supplier?.name ?? NO_SUPPLIER_LABEL));
    return Array.from(set);
  }, [filtered]);

  const tableRows = useMemo(
    () =>
      [...filtered].sort(
        (a, b) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime(),
      ),
    [filtered],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">
          Histórico de Preço — {ingredientName}
        </CardTitle>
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
          <p className="text-gray-500 text-sm">
            Sem histórico de preço no período.
          </p>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis
                  tickFormatter={(v) => formatAxisBRL(v)}
                  tick={{ fontSize: 11 }}
                  width={60}
                />
                <Tooltip
                  formatter={(value, name) => [
                    formatBRL(Number(value)),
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

            <Table className="mt-4">
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Preço</TableHead>
                  <TableHead>Fornecedor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tableRows.map((h, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      {format(new Date(h.changedAt), 'dd/MM/yyyy')}
                    </TableCell>
                    <TableCell>{formatBRL(h.price)}</TableCell>
                    <TableCell>{h.supplier?.name ?? NO_SUPPLIER_LABEL}</TableCell>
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
