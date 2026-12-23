'use client';
import { useState } from 'react';
import { useDashboardProducts, useDashboardSummary } from '@/hooks/use-dashboard';
import type { DashboardProduct } from '@/hooks/use-dashboard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import RoiBarChart from './components/roi-bar-chart';
import MarginPieChart from './components/margin-pie-chart';
import CostScatterChart from './components/cost-scatter-chart';
import StockAlerts from './components/stock-alerts';
import { formatBRL, formatPercent } from '@/lib/number';

type SortKey = keyof Pick<DashboardProduct, 'name' | 'costPrice' | 'salePrice' | 'margin' | 'marginPct' | 'roi'>;
type SortDir = 'asc' | 'desc';

const classificationVariant = (
  c: string,
): 'default' | 'secondary' | 'destructive' | 'outline' =>
  c === 'ALTO'
    ? 'default'
    : c === 'MEDIO'
      ? 'secondary'
      : c === 'SEM_CUSTO'
        ? 'outline'
        : 'destructive';

const CLASSIFICATION_LABELS: Record<string, string> = {
  ALTO: 'ALTO',
  MEDIO: 'MÉDIO',
  BAIXO: 'BAIXO',
  SEM_CUSTO: 'Sem custo',
};

export default function DashboardPage() {
  const { data: products = [], isLoading } = useDashboardProducts();
  const { data: summary } = useDashboardSummary();
  const [sortKey, setSortKey] = useState<SortKey>('roi');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [filterClassification, setFilterClassification] = useState('');

  const sorted = [...products]
    .filter((p: DashboardProduct) => !filterClassification || p.classification === filterClassification)
    .sort((a: DashboardProduct, b: DashboardProduct) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return sortDir === 'asc' ? (av as number) - (bv as number) : (bv as number) - (av as number);
    });

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('desc'); }
  };

  const th = (key: SortKey, label: string) => (
    <TableHead
      className="cursor-pointer select-none hover:bg-gray-50"
      onClick={() => toggleSort(key)}
    >
      {label} {sortKey === key ? (sortDir === 'asc' ? '↑' : '↓') : ''}
    </TableHead>
  );

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-sm text-gray-500">Produtos Ativos</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary?.totalProducts ?? '—'}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-sm text-gray-500">Margem Média</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary ? formatPercent(summary.avgMarginPct) : '—'}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-sm text-gray-500">ROI Médio</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{summary ? formatPercent(summary.avgRoi) : '—'}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-sm text-gray-500">Margem Baixa</CardTitle></CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {summary?.lowMarginCount ?? '—'}
              {summary && summary.lowMarginCount > 0 && (
                <Badge variant="destructive" className="ml-2 text-sm">{summary.lowMarginCount}</Badge>
              )}
            </p>
            {summary?.noCostCount ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {summary.noCostCount} sem custo (fora das médias)
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Stock alerts */}
      {summary?.stockAlerts && summary.stockAlerts.length > 0 && (
        <StockAlerts alerts={summary.stockAlerts} />
      )}

      {/* Filter + Table */}
      <div>
        <div className="mb-3 flex flex-wrap gap-2">
          {['', 'ALTO', 'MEDIO', 'BAIXO', 'SEM_CUSTO'].map((c) => (
            <button
              key={c}
              onClick={() => setFilterClassification(c)}
              className={`px-3 py-1 rounded text-sm border ${filterClassification === c ? 'bg-gray-800 text-white' : 'bg-white'}`}
            >
              {c ? CLASSIFICATION_LABELS[c] : 'Todos'}
            </button>
          ))}
        </div>

        {isLoading ? (
          <p className="text-gray-500">Carregando...</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {th('name', 'Produto')}
                <TableHead>Categoria</TableHead>
                {th('costPrice', 'Custo')}
                {th('salePrice', 'Venda')}
                {th('margin', 'Margem R$')}
                {th('marginPct', 'Margem %')}
                {th('roi', 'ROI %')}
                <TableHead>Classe</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((p: DashboardProduct) => (
                <TableRow
                  key={p.id}
                  className={
                    p.classification === 'ALTO'
                      ? 'bg-green-50'
                      : p.classification === 'MEDIO'
                        ? 'bg-yellow-50'
                        : p.classification === 'SEM_CUSTO'
                          ? 'bg-gray-50'
                          : 'bg-red-50'
                  }
                >
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="text-gray-500">{p.categoryName}</TableCell>
                  <TableCell>{formatBRL(p.costPrice)}</TableCell>
                  <TableCell>{formatBRL(p.salePrice)}</TableCell>
                  <TableCell>{formatBRL(p.margin)}</TableCell>
                  <TableCell>{formatPercent(p.marginPct)}</TableCell>
                  <TableCell>{formatPercent(p.roi)}</TableCell>
                  <TableCell>
                    <Badge variant={classificationVariant(p.classification)}>
                      {CLASSIFICATION_LABELS[p.classification] ?? p.classification}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Charts */}
      {products.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <RoiBarChart products={products.filter((p) => p.costPrice > 0)} />
          <MarginPieChart products={products.filter((p) => p.costPrice > 0)} />
          <CostScatterChart products={products.filter((p) => p.costPrice > 0)} />
        </div>
      )}
    </div>
  );
}
