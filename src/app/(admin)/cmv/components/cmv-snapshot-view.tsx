'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { formatBRL, formatNumber, formatPercent } from '@/lib/number';
import {
  CMV_CHANNEL_LABELS,
  CMV_CLASS_LABELS,
  CMV_CLASS_ORDER,
  type ClassBalance,
  type ClassReconciliation,
  type CmvClass,
  type CmvImpactKind,
  type CmvPeriodDetail,
  type CmvSnapshot,
  type CmvSnapshotPayload,
  type InventoryClassValues,
} from '@/types/cmv';
import { formatDateBR, formatDateTimeBR } from '../format';

const IMPACT_KIND_LABELS: Record<CmvImpactKind, string> = {
  SALE: 'Venda',
  LOSS: 'Perda',
  WASTE: 'Descarte',
  INTERNAL_CONSUMPTION: 'Consumo interno',
  ADJUSTMENT: 'Ajuste',
  ABNORMAL_LOSS: 'Perda anormal',
};

const sumClassValues = (
  values: Record<string, { quantity: number; value: number }>,
): number =>
  Object.values(values ?? {}).reduce(
    (total, entry) => total + Number(entry?.value ?? 0),
    0,
  );

const normalizeClassBalance = (
  value: Partial<ClassBalance> | null | undefined,
): ClassBalance => ({
  quantity: Number(value?.quantity ?? 0),
  value: Number(value?.value ?? 0),
});

const normalizeClasses = (
  values: Partial<InventoryClassValues> | null | undefined,
): InventoryClassValues => {
  const result = {} as InventoryClassValues;
  for (const cls of CMV_CLASS_ORDER) {
    result[cls] = normalizeClassBalance(values?.[cls]);
  }
  return result;
};

const normalizeReconciliation = (
  value: Partial<ClassReconciliation> | null | undefined,
): ClassReconciliation => ({
  openingQuantity: Number(value?.openingQuantity ?? 0),
  openingValue: Number(value?.openingValue ?? 0),
  entriesQuantity: Number(value?.entriesQuantity ?? 0),
  entriesValue: Number(value?.entriesValue ?? 0),
  exitsQuantity: Number(value?.exitsQuantity ?? 0),
  exitsValue: Number(value?.exitsValue ?? 0),
  closingQuantity: Number(value?.closingQuantity ?? 0),
  closingValue: Number(value?.closingValue ?? 0),
  deviationQuantity: Number(value?.deviationQuantity ?? 0),
  deviationValue: Number(value?.deviationValue ?? 0),
});

const normalizePayload = (
  raw: Partial<CmvSnapshotPayload> | null | undefined,
): CmvSnapshotPayload => {
  const source = raw ?? {};
  const rawByClass = source.byClass;
  const byClass = {} as Record<CmvClass, ClassReconciliation>;
  for (const cls of CMV_CLASS_ORDER) {
    byClass[cls] = normalizeReconciliation(rawByClass?.[cls]);
  }
  const sourceArray = <T,>(value: T[] | undefined | null): T[] =>
    Array.isArray(value) ? value : [];
  const coveragePending = sourceArray(source.coverage?.pending).map(
    (entry) => ({
      itemId: entry?.itemId ?? '',
      name: entry?.name ?? 'Item',
      reason: entry?.reason ?? '',
    }),
  );
  return {
    period: source.period ?? {
      id: '',
      type: 'MONTHLY',
      periodKey: '',
      version: 0,
      startDate: '',
      endDate: '',
    },
    coverage: {
      required: Number(source.coverage?.required ?? 0),
      counted: Number(source.coverage?.counted ?? 0),
      estimatedItems: Number(source.coverage?.estimatedItems ?? 0),
      pending: coveragePending,
    },
    opening: normalizeClasses(source.opening),
    closing: normalizeClasses(source.closing),
    purchasesNet: Number(source.purchasesNet ?? 0),
    conversionCosts: Number(source.conversionCosts ?? 0),
    production: {
      inputs: Number(source.production?.inputs ?? 0),
      outputs: Number(source.production?.outputs ?? 0),
      wipDelta: Number(source.production?.wipDelta ?? 0),
      abnormalLoss: Number(source.production?.abnormalLoss ?? 0),
      waste: Number(source.production?.waste ?? 0),
    },
    wipOrders: sourceArray(source.wipOrders),
    sales: {
      grossRevenue: Number(source.sales?.grossRevenue ?? 0),
      discounts: Number(source.sales?.discounts ?? 0),
      netRevenue: Number(source.sales?.netRevenue ?? 0),
      orders: Number(source.sales?.orders ?? 0),
      items: Number(source.sales?.items ?? 0),
    },
    cmvTeorico: Number(source.cmvTeorico ?? 0),
    cmvEfetivoVendas: Number(source.cmvEfetivoVendas ?? 0),
    losses: {
      loss: Number(source.losses?.loss ?? 0),
      waste: Number(source.losses?.waste ?? 0),
      internalConsumption: Number(source.losses?.internalConsumption ?? 0),
      abnormalLoss: Number(source.losses?.abnormalLoss ?? 0),
    },
    adjustments: {
      positive: Number(source.adjustments?.positive ?? 0),
      negative: Number(source.adjustments?.negative ?? 0),
      netOutflow: Number(source.adjustments?.netOutflow ?? 0),
    },
    consumoApuradoInventario: Number(source.consumoApuradoInventario ?? 0),
    saidasConhecidas: Number(source.saidasConhecidas ?? 0),
    desvioCmv: Number(source.desvioCmv ?? 0),
    desvioTeoricoEfetivo: Number(source.desvioTeoricoEfetivo ?? 0),
    byClass,
    byCategory: sourceArray(source.byCategory).map((row) => ({
      categoryId: row?.categoryId ?? null,
      categoryName: row?.categoryName ?? 'Sem categoria',
      cmvTeorico: Number(row?.cmvTeorico ?? 0),
      cmvEfetivoVendas: Number(row?.cmvEfetivoVendas ?? 0),
      salesNet: Number(row?.salesNet ?? 0),
      desvio: Number(row?.desvio ?? 0),
    })),
    byChannel: sourceArray(source.byChannel).map((row) => ({
      channel: row?.channel ?? 'MESA',
      salesNet: Number(row?.salesNet ?? 0),
      cmvTeorico: Number(row?.cmvTeorico ?? 0),
      cmvEfetivoVendas: Number(row?.cmvEfetivoVendas ?? 0),
    })),
    byItem: sourceArray(source.byItem).map((row) => ({
      itemId: row?.itemId ?? '',
      name: row?.name ?? 'Item',
      categoryId: row?.categoryId ?? null,
      categoryName: row?.categoryName ?? 'Sem categoria',
      quantitySold: Number(row?.quantitySold ?? 0),
      quantity: Number(row?.quantity ?? 0),
      salesNet: Number(row?.salesNet ?? 0),
      cmvTeorico: Number(row?.cmvTeorico ?? 0),
      cmvEfetivoVendas: Number(row?.cmvEfetivoVendas ?? 0),
      losses: Number(row?.losses ?? 0),
      waste: Number(row?.waste ?? 0),
      internalConsumption: Number(row?.internalConsumption ?? 0),
      abnormalLoss: Number(row?.abnormalLoss ?? 0),
      adjustments: Number(row?.adjustments ?? 0),
      margin: Number(row?.margin ?? 0),
    })),
    byDay: sourceArray(source.byDay).map((row) => ({
      date: row?.date ?? '',
      salesNet: Number(row?.salesNet ?? 0),
      grossRevenue: Number(row?.grossRevenue ?? 0),
      discounts: Number(row?.discounts ?? 0),
      cmvTeorico: Number(row?.cmvTeorico ?? 0),
      cmvEfetivoVendas: Number(row?.cmvEfetivoVendas ?? 0),
      losses: Number(row?.losses ?? 0),
      waste: Number(row?.waste ?? 0),
      internalConsumption: Number(row?.internalConsumption ?? 0),
      abnormalLoss: Number(row?.abnormalLoss ?? 0),
      adjustments: Number(row?.adjustments ?? 0),
      items: sourceArray(row?.items),
    })),
    topImpacts: sourceArray(source.topImpacts).map((row) => ({
      itemId: row?.itemId ?? '',
      name: row?.name ?? 'Item',
      kind: row?.kind ?? 'SALE',
      value: Number(row?.value ?? 0),
      quantity: Number(row?.quantity ?? 0),
    })),
    rolledForwardMovements: sourceArray(source.rolledForwardMovements).map(
      (row) => ({
        itemId: row?.itemId ?? '',
        name: row?.name ?? 'Item',
        type: row?.type ?? '',
        quantity: Number(row?.quantity ?? 0),
        value: Number(row?.value ?? 0),
        businessDate: row?.businessDate ?? '',
        reason: row?.reason ?? '',
      }),
    ),
    warnings: sourceArray(source.warnings).map((warning) => String(warning)),
    openingItems: source.openingItems,
    closingItems: source.closingItems,
  };
};

interface CmvSnapshotViewProps {
  period: CmvPeriodDetail;
}

export default function CmvSnapshotView({ period }: CmvSnapshotViewProps) {
  const snapshots: CmvSnapshot[] = [...(period.snapshots ?? [])].sort(
    (a, b) => b.version - a.version,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedId(null);
  }, [period.id]);

  if (snapshots.length === 0) {
    return (
      <section className="rounded-lg border bg-card p-4">
        <h2 className="text-lg font-semibold">Snapshot do período</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Este período ainda não possui snapshot congelado. Feche o período para
          gerar a versão imutável.
        </p>
      </section>
    );
  }

  const selected =
    snapshots.find((snapshot) => snapshot.id === selectedId) ?? snapshots[0];
  const payload = normalizePayload(selected.payload);
  const summary = {
    grossMarginValue: Number(selected.summary?.grossMarginValue ?? 0),
    grossMarginPct: Number(selected.summary?.grossMarginPct ?? 0),
    salesNet: Number(
      selected.summary?.salesNet ?? payload.sales.netRevenue ?? 0,
    ),
  };
  const openingTotal = sumClassValues(payload.opening);
  const closingTotal = sumClassValues(payload.closing);

  return (
    <section className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Snapshot do período</h2>
        <Badge data-testid="snapshot-frozen-badge" variant="secondary">
          Congelado (imutável)
        </Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        Snapshot congelado do fechamento. Os valores não podem ser editados;
        para alterar, reabra o período e gere uma nova versão.
      </p>

      <div
        data-testid="snapshot-versions"
        className="rounded-md border p-3 text-sm"
      >
        <h3 className="mb-2 font-medium">Versões do snapshot</h3>
        <ul className="flex flex-col gap-1">
          {snapshots.map((snapshot) => (
            <li key={snapshot.id}>
              <button
                type="button"
                onClick={() => setSelectedId(snapshot.id)}
                aria-pressed={selected.id === snapshot.id}
                className={
                  selected.id === snapshot.id
                    ? 'rounded-md border border-primary bg-muted px-2 py-1 text-left'
                    : 'rounded-md border px-2 py-1 text-left text-muted-foreground'
                }
              >
                <span className="font-medium">Versão {snapshot.version}</span>
                {snapshot.id === snapshots[0].id ? ' (atual)' : ''} · criada
                por {snapshot.createdBy} em{' '}
                {formatDateTimeBR(snapshot.createdAt)}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-md border p-3">
          <p className="text-xs text-muted-foreground">CMV teórico</p>
          <p data-testid="snapshot-cmv-teorico" className="font-semibold">
            {formatBRL(payload.cmvTeorico)}
          </p>
        </div>
        <div className="rounded-md border p-3">
          <p className="text-xs text-muted-foreground">CMV efetivo</p>
          <p data-testid="snapshot-cmv-efetivo" className="font-semibold">
            {formatBRL(payload.cmvEfetivoVendas)}
          </p>
        </div>
        <div className="rounded-md border p-3">
          <p className="text-xs text-muted-foreground">Desvio de CMV</p>
          <p data-testid="snapshot-desvio-cmv" className="font-semibold">
            {formatBRL(payload.desvioCmv)}
          </p>
        </div>
        <div className="rounded-md border p-3">
          <p className="text-xs text-muted-foreground">
            Desvio teórico-efetivo
          </p>
          <p data-testid="snapshot-desvio-teorico" className="font-semibold">
            {formatBRL(payload.desvioTeoricoEfetivo)}
          </p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Margem bruta: {formatBRL(summary.grossMarginValue)} (
        {formatPercent(summary.grossMarginPct)}) · Vendas líquidas:{' '}
        {formatBRL(summary.salesNet)}
      </p>

      <section
        data-testid="snapshot-reconciliation"
        className="rounded-md border p-3"
      >
        <h3 className="mb-2 font-medium">Reconciliação</h3>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm md:grid-cols-4">
          <div>
            <dt className="text-muted-foreground">Abertura total</dt>
            <dd>{formatBRL(openingTotal)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Compras líquidas</dt>
            <dd>{formatBRL(payload.purchasesNet)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Custos de conversão</dt>
            <dd>{formatBRL(payload.conversionCosts)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Fechamento total</dt>
            <dd>{formatBRL(closingTotal)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Consumo apurado</dt>
            <dd>{formatBRL(payload.consumoApuradoInventario)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Saídas conhecidas</dt>
            <dd>{formatBRL(payload.saidasConhecidas)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Vendas líquidas</dt>
            <dd>{formatBRL(payload.sales.netRevenue)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Desvio de CMV</dt>
            <dd>{formatBRL(payload.desvioCmv)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Produção (entradas)</dt>
            <dd>{formatBRL(payload.production.inputs)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Produção (saídas)</dt>
            <dd>{formatBRL(payload.production.outputs)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">
              Perdas / descarte / consumo interno
            </dt>
            <dd>
              {formatBRL(payload.losses.loss)} / {formatBRL(payload.losses.waste)}{' '}
              / {formatBRL(payload.losses.internalConsumption)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Ajustes líquidos</dt>
            <dd>{formatBRL(payload.adjustments.netOutflow)}</dd>
          </div>
        </dl>
      </section>

      <section data-testid="snapshot-classes" className="overflow-x-auto">
        <h3 className="mb-2 font-medium">Reconciliação por classe</h3>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="py-1 pr-3">Classe</th>
              <th className="py-1 pr-3">Abertura</th>
              <th className="py-1 pr-3">Entradas</th>
              <th className="py-1 pr-3">Saídas</th>
              <th className="py-1 pr-3">Fechamento</th>
              <th className="py-1 pr-3">Desvio</th>
            </tr>
          </thead>
          <tbody>
            {CMV_CLASS_ORDER.map((cls) => {
              const row = payload.byClass[cls];
              return (
                <tr
                  key={cls}
                  data-testid={`snapshot-class-${cls}`}
                  className="border-b last:border-b-0"
                >
                  <td className="py-1 pr-3 font-medium">
                    {CMV_CLASS_LABELS[cls]}
                  </td>
                  <td className="py-1 pr-3">
                    {formatNumber(row.openingQuantity)} un ·{' '}
                    {formatBRL(row.openingValue)}
                  </td>
                  <td className="py-1 pr-3">
                    {formatBRL(row.entriesValue)}
                  </td>
                  <td className="py-1 pr-3">{formatBRL(row.exitsValue)}</td>
                  <td className="py-1 pr-3">
                    {formatNumber(row.closingQuantity)} un ·{' '}
                    {formatBRL(row.closingValue)}
                  </td>
                  <td className="py-1 pr-3">
                    {formatNumber(row.deviationQuantity)} un ·{' '}
                    {formatBRL(row.deviationValue)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section data-testid="snapshot-by-category" className="overflow-x-auto">
          <h3 className="mb-2 font-medium">Por categoria</h3>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="py-1 pr-3">Categoria</th>
                <th className="py-1 pr-3">Vendas</th>
                <th className="py-1 pr-3">CMV teórico</th>
                <th className="py-1 pr-3">CMV efetivo</th>
                <th className="py-1 pr-3">Desvio</th>
              </tr>
            </thead>
            <tbody>
              {payload.byCategory.map((row) => (
                <tr key={row.categoryId ?? '__none__'} className="border-b">
                  <td className="py-1 pr-3">{row.categoryName}</td>
                  <td className="py-1 pr-3">{formatBRL(row.salesNet)}</td>
                  <td className="py-1 pr-3">{formatBRL(row.cmvTeorico)}</td>
                  <td className="py-1 pr-3">
                    {formatBRL(row.cmvEfetivoVendas)}
                  </td>
                  <td className="py-1 pr-3">{formatBRL(row.desvio)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section data-testid="snapshot-by-channel" className="overflow-x-auto">
          <h3 className="mb-2 font-medium">Por canal</h3>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="py-1 pr-3">Canal</th>
                <th className="py-1 pr-3">Vendas</th>
                <th className="py-1 pr-3">CMV teórico</th>
                <th className="py-1 pr-3">CMV efetivo</th>
              </tr>
            </thead>
            <tbody>
              {payload.byChannel.map((row) => (
                <tr key={row.channel} className="border-b">
                  <td className="py-1 pr-3">
                    {CMV_CHANNEL_LABELS[row.channel]}
                  </td>
                  <td className="py-1 pr-3">{formatBRL(row.salesNet)}</td>
                  <td className="py-1 pr-3">{formatBRL(row.cmvTeorico)}</td>
                  <td className="py-1 pr-3">
                    {formatBRL(row.cmvEfetivoVendas)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section data-testid="snapshot-by-day" className="overflow-x-auto">
        <h3 className="mb-2 font-medium">Por dia</h3>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="py-1 pr-3">Data</th>
              <th className="py-1 pr-3">Vendas</th>
              <th className="py-1 pr-3">CMV teórico</th>
              <th className="py-1 pr-3">CMV efetivo</th>
              <th className="py-1 pr-3">Perdas</th>
              <th className="py-1 pr-3">Descarte</th>
              <th className="py-1 pr-3">Consumo interno</th>
              <th className="py-1 pr-3">Perda anormal</th>
              <th className="py-1 pr-3">Ajustes</th>
            </tr>
          </thead>
          <tbody>
            {payload.byDay.map((row) => (
              <tr key={row.date} className="border-b">
                <td className="py-1 pr-3">{formatDateBR(row.date)}</td>
                <td className="py-1 pr-3">{formatBRL(row.salesNet)}</td>
                <td className="py-1 pr-3">{formatBRL(row.cmvTeorico)}</td>
                <td className="py-1 pr-3">{formatBRL(row.cmvEfetivoVendas)}</td>
                <td className="py-1 pr-3">{formatBRL(row.losses)}</td>
                <td className="py-1 pr-3">{formatBRL(row.waste)}</td>
                <td className="py-1 pr-3">
                  {formatBRL(row.internalConsumption)}
                </td>
                <td className="py-1 pr-3">{formatBRL(row.abnormalLoss)}</td>
                <td className="py-1 pr-3">{formatBRL(row.adjustments)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section data-testid="snapshot-by-item" className="overflow-x-auto">
        <h3 className="mb-2 font-medium">Por item</h3>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="py-1 pr-3">Item</th>
              <th className="py-1 pr-3">Categoria</th>
              <th className="py-1 pr-3">Qtd vendida</th>
              <th className="py-1 pr-3">Vendas</th>
              <th className="py-1 pr-3">CMV teórico</th>
              <th className="py-1 pr-3">CMV efetivo</th>
              <th className="py-1 pr-3">Perdas</th>
              <th className="py-1 pr-3">Descarte</th>
              <th className="py-1 pr-3">Consumo interno</th>
              <th className="py-1 pr-3">Perda anormal</th>
              <th className="py-1 pr-3">Ajustes</th>
              <th className="py-1 pr-3">Margem</th>
            </tr>
          </thead>
          <tbody>
            {payload.byItem.map((row) => (
              <tr key={row.itemId} className="border-b">
                <td className="py-1 pr-3 font-medium">{row.name}</td>
                <td className="py-1 pr-3">{row.categoryName}</td>
                <td className="py-1 pr-3">
                  {formatNumber(row.quantitySold)}
                </td>
                <td className="py-1 pr-3">{formatBRL(row.salesNet)}</td>
                <td className="py-1 pr-3">{formatBRL(row.cmvTeorico)}</td>
                <td className="py-1 pr-3">{formatBRL(row.cmvEfetivoVendas)}</td>
                <td className="py-1 pr-3">{formatBRL(row.losses)}</td>
                <td className="py-1 pr-3">{formatBRL(row.waste)}</td>
                <td className="py-1 pr-3">
                  {formatBRL(row.internalConsumption)}
                </td>
                <td className="py-1 pr-3">{formatBRL(row.abnormalLoss)}</td>
                <td className="py-1 pr-3">{formatBRL(row.adjustments)}</td>
                <td className="py-1 pr-3">{formatBRL(row.margin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          data-testid="snapshot-top-impacts"
          className="overflow-x-auto"
        >
          <h3 className="mb-2 font-medium">Maiores impactos</h3>
          {payload.topImpacts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sem impactos relevantes no período.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="py-1 pr-3">Item</th>
                  <th className="py-1 pr-3">Tipo</th>
                  <th className="py-1 pr-3">Quantidade</th>
                  <th className="py-1 pr-3">Valor</th>
                </tr>
              </thead>
              <tbody>
                {payload.topImpacts.map((row) => (
                  <tr
                    key={`${row.itemId}-${row.kind}`}
                    className="border-b"
                  >
                    <td className="py-1 pr-3">{row.name}</td>
                    <td className="py-1 pr-3">
                      {IMPACT_KIND_LABELS[row.kind]}
                    </td>
                    <td className="py-1 pr-3">
                      {formatNumber(row.quantity)}
                    </td>
                    <td className="py-1 pr-3">{formatBRL(row.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section data-testid="snapshot-coverage" className="text-sm">
          <h3 className="mb-2 font-medium">Cobertura do snapshot</h3>
          <p>
            {payload.coverage.counted} de {payload.coverage.required} contados ·{' '}
            {payload.coverage.estimatedItems} estimados ·{' '}
            {payload.coverage.pending.length} pendentes
          </p>
          {payload.coverage.pending.length > 0 ? (
            <ul className="mt-1 list-disc pl-5 text-destructive">
              {payload.coverage.pending.map((entry) => (
                <li key={`${entry.itemId}-${entry.reason}`}>
                  {entry.name} — {entry.reason}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>

      <section data-testid="snapshot-warnings">
        <h3 className="mb-2 font-medium">Avisos</h3>
        {payload.warnings.length > 0 ? (
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {payload.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nenhum aviso registrado.
          </p>
        )}
      </section>

      {payload.rolledForwardMovements.length > 0 ? (
        <section data-testid="snapshot-rolled-forward" className="text-sm">
          <h3 className="mb-2 font-medium">Movimentos rolados até o corte</h3>
          <ul className="list-disc space-y-1 pl-5">
            {payload.rolledForwardMovements.map((movement, index) => (
              <li key={`${movement.itemId}-${movement.businessDate}-${index}`}>
                {movement.name} · {movement.type} ·{' '}
                {formatNumber(movement.quantity)} · {formatBRL(movement.value)}{' '}
                · {formatDateBR(movement.businessDate)} ({movement.reason})
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </section>
  );
}
