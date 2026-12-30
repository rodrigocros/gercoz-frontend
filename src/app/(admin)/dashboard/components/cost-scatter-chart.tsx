'use client';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { DashboardProduct } from '@/hooks/use-dashboard';
import { formatBRL, formatNumber } from '@/lib/number';

export default function CostScatterChart({ products }: { products: DashboardProduct[] }) {
  const data = products
    .filter(
      (p) =>
        p.classification !== 'SEM_CUSTO' &&
        p.costPrice > 0 &&
        (p.theoreticalCost ?? p.costPrice) > 0,
    )
    .map((p) => ({
      cost: p.theoreticalCost ?? p.costPrice,
      price: p.salePrice,
      name: p.name,
    }));

  return (
    <Card>
      <CardHeader><CardTitle className="whitespace-normal break-words text-sm">Custo teórico × Preço de Venda</CardTitle></CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={200}>
          <ScatterChart>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="cost" name="Custo teórico" tickFormatter={(v) => `R$ ${formatNumber(Number(v), 0)}`} tick={{ fontSize: 11 }} />
            <YAxis dataKey="price" name="Preço" tickFormatter={(v) => `R$ ${formatNumber(Number(v), 0)}`} tick={{ fontSize: 11 }} />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(v) => formatBRL(Number(v ?? 0))} />
            <Scatter data={data} fill="#2563eb" />
          </ScatterChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
