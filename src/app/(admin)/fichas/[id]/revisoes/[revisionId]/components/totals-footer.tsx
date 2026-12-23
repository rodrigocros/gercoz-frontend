import { formatBRL, formatNumber, formatQuantity } from '@/lib/number';
import type { SheetTotals } from '@/types/technical-sheet';

interface TotalsFooterProps {
  totals: SheetTotals | null;
  isCalculating: boolean;
  error: string | null;
}

const formatScale = (scale: number): string => formatNumber(scale);

const TotalsItem = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col">
    <span className="text-xs text-muted-foreground">{label}</span>
    <span className="text-sm font-semibold">{value}</span>
  </div>
);

export default function TotalsFooter({
  totals,
  isCalculating,
  error,
}: TotalsFooterProps) {
  const incompleteNotice =
    totals && !totals.costComplete
      ? `Custo incompleto — preço ausente: ${totals.missingPrices.join(', ')}`
      : null;

  return (
    <div className="space-y-2">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {incompleteNotice ? (
        <p className="text-sm text-amber-600">{incompleteNotice}</p>
      ) : null}

      {totals ? (
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <TotalsItem
            label="Rendimento útil"
            value={formatQuantity(totals.usefulWeight, totals.yieldUnit)}
          />
          <TotalsItem label="Escala" value={formatScale(totals.scale)} />
          <TotalsItem label="Custo total" value={formatBRL(totals.costTotal)} />
          <TotalsItem
            label="Custo/kg útil"
            value={formatBRL(totals.costPerKgUseful)}
          />
          <TotalsItem
            label="Custo/porção"
            value={formatBRL(totals.costPerPortion)}
          />
          <TotalsItem
            label="Sobra"
            value={
              totals.leftover === null
                ? '—'
                : `${formatQuantity(totals.leftover, totals.yieldUnit)} · ${formatBRL(totals.leftoverValue)}`
            }
          />
        </div>
      ) : null}

      {isCalculating ? (
        <p className="text-xs text-muted-foreground">calculando…</p>
      ) : null}
    </div>
  );
}
