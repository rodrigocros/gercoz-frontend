'use client';
import { PieChart, Pie, Cell, Legend, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { DashboardProduct } from '@/hooks/use-dashboard';
import { formatPercent } from '@/lib/number';

const COLORS: Record<string, string> = {
  ALTO: '#16a34a',
  MEDIO: '#ca8a04',
  BAIXO: '#dc2626',
  SEM_CUSTO: '#64748b',
};

export default function MarginPieChart({ products }: { products: DashboardProduct[] }) {
  const eligible = products.filter(
    (p) =>
      p.classification !== 'SEM_CUSTO' &&
      p.costPrice > 0 &&
      (p.theoreticalCost ?? p.costPrice) > 0,
  );
  const counts = eligible.reduce(
    (acc, p) => { acc[p.classification] = (acc[p.classification] ?? 0) + 1; return acc; },
    {} as Record<string, number>,
  );
  const data = Object.entries(counts).map(([name, value]) => ({ name, value }));

  return (
    <Card>
      <CardHeader><CardTitle className="whitespace-normal break-words text-sm">Distribuição por Margem</CardTitle></CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${formatPercent((percent ?? 0) * 100, 0)}`}>
              {data.map((entry) => (
                <Cell key={entry.name} fill={COLORS[entry.name] ?? '#888'} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
