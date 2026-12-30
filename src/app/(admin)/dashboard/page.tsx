'use client';
import { useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import {
  useDashboardProducts,
  useDashboardSummary,
  type DashboardProduct,
} from '@/hooks/use-dashboard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import RoiBarChart from './components/roi-bar-chart';
import MarginPieChart from './components/margin-pie-chart';
import CostScatterChart from './components/cost-scatter-chart';
import StockAlerts from './components/stock-alerts';
import PendingPanel from './components/pending-panel';
import DashboardPeriodSelector, {
  createDashboardPeriodSelection,
  isDashboardRangeValid,
  resolveDashboardRange,
} from './components/period-selector';
import { formatBRL, formatPercent } from '@/lib/number';

const ALLOWED_ROLES = ['ADMIN', 'CHEF'];

type SortKey =
  | 'name'
  | 'theoreticalCost'
  | 'costPrice'
  | 'salePrice'
  | 'margin'
  | 'marginPct'
  | 'roi';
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

const isChartEligible = (p: DashboardProduct): boolean =>
  p.classification !== 'SEM_CUSTO' &&
  p.costPrice > 0 &&
  (p.theoreticalCost ?? p.costPrice) > 0;

const sortValue = (p: DashboardProduct, key: SortKey): number => {
  switch (key) {
    case 'theoreticalCost':
      return p.theoreticalCost ?? 0;
    case 'costPrice':
      return p.averageStockCost ?? p.costPrice;
    case 'salePrice':
      return p.salePrice;
    case 'margin':
      return p.classification === 'SEM_CUSTO' ? 0 : p.margin;
    case 'marginPct':
      return p.classification === 'SEM_CUSTO' ? 0 : p.marginPct;
    case 'roi':
      return p.classification === 'SEM_CUSTO' ? 0 : p.roi;
    case 'name':
    default:
      return 0;
  }
};

function DashboardContent() {
  const [selection, setSelection] = useState(() =>
    createDashboardPeriodSelection(),
  );
  const [sortKey, setSortKey] = useState<SortKey>('roi');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [filterClassification, setFilterClassification] = useState('');

  const range = resolveDashboardRange(selection);
  const rangeValid = isDashboardRangeValid(range);

  const productsQuery = useDashboardProducts();
  const summaryQuery = useDashboardSummary(
    { from: range.from, to: range.to },
    { enabled: rangeValid },
  );

  const products = productsQuery.data ?? [];
  const summary = summaryQuery.data;
  const chartProducts = products.filter(isChartEligible);
  const stockAlerts = summary?.stockAlerts ?? summary?.ingredientsLowStock ?? [];

  const sorted = [...products]
    .filter((p) => !filterClassification || p.classification === filterClassification)
    .sort((a, b) => {
      if (sortKey === 'name') {
        const cmp = a.name.localeCompare(b.name);
        return sortDir === 'asc' ? cmp : -cmp;
      }
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      return sortDir === 'asc' ? av - bv : bv - av;
    });

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('desc'); }
  };

  const th = (key: SortKey, label: string) => (
    <TableHead
      className="cursor-pointer select-none whitespace-normal break-words hover:bg-gray-50"
      onClick={() => toggleSort(key)}
    >
      {label} {sortKey === key ? (sortDir === 'asc' ? '↑' : '↓') : ''}
    </TableHead>
  );

  const noCostCount = summary
    ? summary.noCostCount ?? summary.semCustoCount ?? 0
    : null;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Vendas, CMV, margem e pendências do restaurante.
        </p>
      </div>

      <DashboardPeriodSelector value={selection} onChange={setSelection} />

      {/* KPI cards */}
      <section aria-label="Resumo do dashboard" className="space-y-3">
        {summaryQuery.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando resumo...
          </p>
        ) : null}
        {summaryQuery.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar o resumo do dashboard.
          </p>
        ) : null}
        {!summaryQuery.isLoading && !summaryQuery.isError && summary ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="min-w-0">
              <CardHeader className="pb-1">
                <CardTitle className="whitespace-normal break-words text-sm text-muted-foreground">
                  Vendas líquidas
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  data-testid="kpi-vendas-liquidas"
                  className="whitespace-normal break-words text-2xl font-bold"
                >
                  {formatBRL(summary.salesNet)}
                </p>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="pb-1">
                <CardTitle className="whitespace-normal break-words text-sm text-muted-foreground">
                  CMV teórico
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  data-testid="kpi-cmv-teorico"
                  className="whitespace-normal break-words text-2xl font-bold"
                >
                  {formatBRL(summary.cmvTeorico)}
                </p>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="pb-1">
                <CardTitle className="whitespace-normal break-words text-sm text-muted-foreground">
                  CMV efetivo
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  data-testid="kpi-cmv-efetivo"
                  className="whitespace-normal break-words text-2xl font-bold"
                >
                  {formatBRL(summary.cmvEfetivo)}
                </p>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="pb-1">
                <CardTitle className="whitespace-normal break-words text-sm text-muted-foreground">
                  Margem bruta
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  data-testid="kpi-margem-bruta"
                  className="whitespace-normal break-words text-2xl font-bold"
                >
                  {formatBRL(summary.grossMarginValue)} (
                  {formatPercent(summary.grossMarginPct)})
                </p>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="pb-1">
                <CardTitle className="whitespace-normal break-words text-sm text-muted-foreground">
                  Consumo apurado por inventário
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  data-testid="kpi-consumo-apurado"
                  className="whitespace-normal break-words text-2xl font-bold"
                >
                  {formatBRL(summary.consumoApuradoInventario)}
                </p>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="pb-1">
                <CardTitle className="whitespace-normal break-words text-sm text-muted-foreground">
                  Desvio de CMV
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  data-testid="kpi-desvio-cmv"
                  className="whitespace-normal break-words text-2xl font-bold"
                >
                  {formatBRL(summary.desvioCmv)}
                </p>
                <p
                  data-testid="kpi-desvio-teorico"
                  className="mt-1 whitespace-normal break-words text-xs text-muted-foreground"
                >
                  Desvio teórico-efetivo:{' '}
                  {formatBRL(summary.desvioTeoricoEfetivo)}
                </p>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="pb-1">
                <CardTitle className="whitespace-normal break-words text-sm text-muted-foreground">
                  Produtos ativos
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  data-testid="kpi-produtos-ativos"
                  className="whitespace-normal break-words text-2xl font-bold"
                >
                  {summary.totalProducts}
                </p>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="pb-1">
                <CardTitle className="whitespace-normal break-words text-sm text-muted-foreground">
                  Margem média
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  data-testid="kpi-margem-media"
                  className="whitespace-normal break-words text-2xl font-bold"
                >
                  {formatPercent(summary.avgMarginPct)}
                </p>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="pb-1">
                <CardTitle className="whitespace-normal break-words text-sm text-muted-foreground">
                  ROI médio
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  data-testid="kpi-roi-medio"
                  className="whitespace-normal break-words text-2xl font-bold"
                >
                  {formatPercent(summary.avgRoi)}
                </p>
              </CardContent>
            </Card>
            <Card className="min-w-0" data-testid="kpi-margem-baixa-card">
              <CardHeader className="pb-1">
                <CardTitle className="whitespace-normal break-words text-sm text-muted-foreground">
                  Margem Baixa
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  data-testid="kpi-margem-baixa"
                  className="whitespace-normal break-words text-2xl font-bold"
                >
                  {summary.lowMarginCount}
                </p>
                <p className="mt-1 whitespace-normal break-words text-xs text-muted-foreground">
                  ALTO: {summary.highMarginCount ?? 0} · MÉDIO:{' '}
                  {summary.mediumMarginCount ?? 0}
                </p>
                <p
                  data-testid="kpi-sem-custo"
                  className="mt-1 whitespace-normal break-words text-xs text-muted-foreground"
                >
                  {noCostCount ?? 0}{' '}
                  {(noCostCount ?? 0) === 1 ? 'item' : 'itens'} sem custo
                  (fora das médias)
                </p>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </section>

      {/* Stock alerts (only minStock > 0) */}
      <StockAlerts alerts={stockAlerts} />

      {/* Global pending panel, not filtered by period */}
      <PendingPanel />

      {/* Products */}
      <section aria-label="Produtos" className="space-y-3">
        <p className="whitespace-normal break-words text-sm text-muted-foreground">
          Custo zero = sem custo cadastrado, fora das médias
        </p>
        <div className="flex flex-wrap gap-2">
          {['', 'ALTO', 'MEDIO', 'BAIXO', 'SEM_CUSTO'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setFilterClassification(c)}
              className={`rounded border px-3 py-1 text-sm ${filterClassification === c ? 'bg-gray-800 text-white' : 'bg-white'}`}
            >
              {c ? CLASSIFICATION_LABELS[c] : 'Todos'}
            </button>
          ))}
        </div>

        {productsQuery.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando produtos...
          </p>
        ) : null}
        {productsQuery.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar os produtos.
          </p>
        ) : null}
        {!productsQuery.isLoading && !productsQuery.isError ? (
          <Table>
            <TableHeader>
              <TableRow>
                {th('name', 'Produto')}
                <TableHead className="whitespace-normal break-words">
                  Categoria
                </TableHead>
                {th('theoreticalCost', 'Custo teórico')}
                {th('costPrice', 'Custo médio em estoque')}
                {th('salePrice', 'Venda')}
                {th('margin', 'Margem R$')}
                {th('marginPct', 'Margem %')}
                {th('roi', 'ROI %')}
                <TableHead className="whitespace-normal break-words">
                  Classe
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((p) => {
                const noCost = p.classification === 'SEM_CUSTO';
                return (
                  <TableRow
                    key={p.id}
                    className={
                      p.classification === 'ALTO'
                        ? 'bg-green-50'
                        : p.classification === 'MEDIO'
                          ? 'bg-yellow-50'
                          : noCost
                            ? 'bg-gray-50'
                            : 'bg-red-50'
                    }
                  >
                    <TableCell className="max-w-xs whitespace-normal break-words font-medium">
                      {p.name}
                    </TableCell>
                    <TableCell className="whitespace-normal break-words text-gray-500">
                      {p.categoryName}
                    </TableCell>
                    <TableCell>
                      {noCost ? '—' : formatBRL(p.theoreticalCost)}
                    </TableCell>
                    <TableCell>
                      {formatBRL(p.averageStockCost ?? p.costPrice)}
                    </TableCell>
                    <TableCell>{formatBRL(p.salePrice)}</TableCell>
                    <TableCell>{noCost ? '—' : formatBRL(p.margin)}</TableCell>
                    <TableCell>
                      {noCost ? '—' : formatPercent(p.marginPct)}
                    </TableCell>
                    <TableCell>{noCost ? '—' : formatPercent(p.roi)}</TableCell>
                    <TableCell>
                      <Badge variant={classificationVariant(p.classification)}>
                        {CLASSIFICATION_LABELS[p.classification] ?? p.classification}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : null}
      </section>

      {/* Charts only for costed products */}
      {chartProducts.length > 0 ? (
        <div
          data-testid="dashboard-charts"
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          <RoiBarChart products={chartProducts} />
          <MarginPieChart products={chartProducts} />
          <CostScatterChart products={chartProducts} />
        </div>
      ) : null}
    </div>
  );
}

export default function DashboardPage() {
  const { user, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <div className="p-6">
        <p role="status" className="text-sm text-muted-foreground">
          Carregando...
        </p>
      </div>
    );
  }

  const role = user?.role;
  if (!role) return null;

  if (!ALLOWED_ROLES.includes(role)) {
    return (
      <div className="p-6">
        <p role="alert" className="text-sm text-destructive">
          Acesso restrito ao Dashboard.
        </p>
      </div>
    );
  }

  return <DashboardContent />;
}
