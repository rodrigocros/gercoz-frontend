'use client';

import type { DraftState } from '@/lib/sheet-payload';
import type { SheetTotals } from '@/types/technical-sheet';
import { formatQuantity } from '@/lib/number';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  CalculationMemoryTable,
  TotalsSummary,
} from '@/components/calculation-memory';

interface CostsTabProps {
  draft: DraftState;
  onChange: (next: DraftState) => void;
  totals: SheetTotals | null;
}

export default function CostsTab({ draft, onChange, totals }: CostsTabProps) {
  const purchaseNeeds = totals?.purchaseNeeds ?? [];
  const missingPrices = totals?.missingPrices ?? [];

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Custos</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="packaging-cost">Embalagem</Label>
          <Input
            id="packaging-cost"
            className="h-11"
            inputMode="decimal"
            value={draft.packagingCost}
            onChange={(event) =>
              onChange({ ...draft, packagingCost: event.target.value })
            }
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="other-costs">Outros custos</Label>
          <Input
            id="other-costs"
            className="h-11"
            inputMode="decimal"
            value={draft.otherCosts}
            onChange={(event) =>
              onChange({ ...draft, otherCosts: event.target.value })
            }
          />
        </div>
      </div>

      <section className="space-y-2">
        <h3 className="text-base font-semibold">Memória de cálculo</h3>
        {totals ? (
          <CalculationMemoryTable
            items={totals.items}
            packagingCost={totals.packagingCost}
            otherCosts={totals.otherCosts}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Aguardando cálculo da formulação.
          </p>
        )}
      </section>

      {totals ? (
        <section className="space-y-3">
          <h3 className="text-base font-semibold">Totais da ficha</h3>
          <TotalsSummary totals={totals} detailed />
        </section>
      ) : null}

      <section className="space-y-2">
        <h3 className="text-base font-semibold">Necessidade de compra</h3>

        {purchaseNeeds.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma necessidade de compra.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="py-2 font-medium">Insumo</th>
                <th className="py-2 font-medium">Quantidade</th>
              </tr>
            </thead>
            <tbody>
              {purchaseNeeds.map((need) => (
                <tr key={need.ingredientId} className="border-b border-border">
                  <td className="py-2">{need.ingredientName}</td>
                  <td className="py-2">
                    {formatQuantity(need.quantity, need.unit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {missingPrices.length > 0 ? (
        <section className="space-y-2">
          <h3 className="text-base font-semibold">Preços ausentes</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {missingPrices.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
