import { render, screen } from '@testing-library/react';
import YieldTab from './yield-tab';
import { emptyDraft } from '@/lib/sheet-payload';
import type { DraftState } from '@/lib/sheet-payload';
import type { SheetTotals } from '@/types/technical-sheet';

const draft = (overrides: Partial<DraftState> = {}): DraftState => ({
  ...emptyDraft(),
  yieldWeight: '3,6',
  yieldUnit: 'KG',
  yieldMode: 'FORMULATION',
  ...overrides,
});

const totals = (
  contributingPcTotal: number | null,
): SheetTotals =>
  ({
    targetUseful: 3.6,
    usefulWeight: 3.6,
    scale: 1,
    yieldMode: 'FORMULATION',
    yieldWeight: 3.6,
    yieldUnit: 'KG',
    standardPortion: 150,
    portionUnit: 'G',
    plannedPortions: 24,
    leftover: 0,
    leftoverValue: 0,
    costTotal: 72,
    costComplete: true,
    costPerKgUseful: 20,
    costAssignedToPortions: 72,
    costPerPortion: 3,
    packagingCost: 0,
    otherCosts: 0,
    purchaseNeeds: [],
    missingPrices: [],
    items: [],
    contributingPcTotal,
  });

describe('YieldTab coerência de PC', () => {
  it('bloqueia visualmente quando o rendimento excede o PC dos contribuintes', () => {
    render(
      <YieldTab draft={draft()} onChange={jest.fn()} totals={totals(3)} />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('excede o total de PC');
    expect(alert).toHaveTextContent('A aprovação desta revisão será bloqueada.');
  });

  it('avisa quando o rendimento fica abaixo do PC dos contribuintes', () => {
    render(
      <YieldTab
        draft={draft({ yieldWeight: '2,5' })}
        onChange={jest.fn()}
        totals={totals(3)}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('menor que o total de PC');
    expect(alert).not.toHaveTextContent('será bloqueada');
  });

  it('não alerta no modo COMPONENT ou quando não há PC calculado', () => {
    const { rerender } = render(
      <YieldTab
        draft={draft({ yieldMode: 'COMPONENT' })}
        onChange={jest.fn()}
        totals={totals(3)}
      />,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(
      <YieldTab draft={draft()} onChange={jest.fn()} totals={totals(null)} />,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
