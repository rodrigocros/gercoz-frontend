import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import type {
  SheetItem,
  TechnicalSheetRevision,
} from '@/types/technical-sheet';
import RevisionView from './revision-view';

const item = (overrides: Partial<SheetItem>): SheetItem => ({
  id: 'i1',
  revisionId: 'r1',
  sortOrder: 0,
  kind: 'INGREDIENT',
  ingredientId: 'ing-1',
  subrecipeRevisionId: null,
  base: 'PC',
  quantity: 100,
  unit: 'G',
  fc: null,
  fco: null,
  notes: null,
  ingredient: { id: 'ing-1', name: 'Frango', unit: 'G', costPrice: 10 },
  ...overrides,
});

const revision: TechnicalSheetRevision = {
  id: 'r1',
  sheetId: 's1',
  revisionNumber: 1,
  status: 'DRAFT',
  yieldWeight: 3.6,
  yieldUnit: 'KG',
  standardPortion: 150,
  portionUnit: 'G',
  plannedPortions: 24,
  leftoverPolicy: 'ALL_TO_PORTIONS',
  packagingCost: null,
  otherCosts: null,
  changeReason: 'Versão inicial',
  notes: null,
  createdBy: 'u1',
  approvedBy: null,
  approvedAt: null,
  validFrom: null,
  supersededAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  items: [
    item({
      id: 'i1',
      sortOrder: 0,
      factorSource: 'FACTOR',
      fc: 1.5,
      fco: 1.2,
      ingredient: { id: 'ing-1', name: 'Frango', unit: 'G', costPrice: 10 },
    }),
    item({
      id: 'i2',
      sortOrder: 1,
      factorSource: 'MANUAL',
      ingredient: { id: 'ing-1', name: 'Arroz', unit: 'G', costPrice: 5 },
    }),
    item({
      id: 'i3',
      sortOrder: 2,
      factorSource: 'MIXED',
      ingredient: { id: 'ing-1', name: 'Molho', unit: 'G', costPrice: 8 },
    }),
    item({
      id: 'i4',
      sortOrder: 3,
      kind: 'SUBRECIPE',
      ingredientId: null,
      ingredient: null,
      subrecipeRevisionId: 'sr1',
      subrecipeRevision: {
        id: 'sr1',
        revisionNumber: 2,
        status: 'APPROVED',
        sheet: { id: 's2', code: 'MOLHO-001', name: 'Molho base' },
      },
    }),
  ],
  steps: [],
  allergens: [],
};

describe('RevisionView', () => {
  it('mostra a origem dos fatores na formulação', () => {
    render(<RevisionView revision={revision} totals={null} revisions={[revision]} />);

    expect(screen.getByText('Origem')).toBeInTheDocument();
    expect(screen.getByText('Fator do catálogo')).toBeInTheDocument();
    expect(screen.getByText('Manual')).toBeInTheDocument();
    expect(screen.getByText('Misto')).toBeInTheDocument();

    expect(screen.getByText('1,5')).toBeInTheDocument();
    expect(screen.getByText('1,2')).toBeInTheDocument();
    expect(screen.queryByText('Fatores do insumo')).not.toBeInTheDocument();
  });

  it('explica o congelamento dos fatores na aba Rendimento', async () => {
    const user = userEvent.setup();
    render(<RevisionView revision={revision} totals={null} revisions={[revision]} />);

    await user.click(screen.getByRole('tab', { name: 'Rendimento' }));

    expect(
      screen.getByText('FC e FCo ficam congelados na aprovação.'),
    ).toBeInTheDocument();
  });

  it('exibe método de rateio, saídas planejadas e aviso quando não há saídas', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <RevisionView
        revision={{
          ...revision,
          allocationMethod: 'ECONOMIC_VALUE',
          outputs: [
            {
              id: 'o1',
              revisionId: 'r1',
              itemId: 'prod-1',
              plannedQuantity: 3.6,
              unit: 'KG',
              isPrimary: true,
              isByproduct: false,
              specificUnitCost: 0,
              allocationValue: 12,
              sortOrder: 0,
              notes: null,
              item: {
                id: 'prod-1',
                name: 'Bolo de cenoura',
                unit: 'KG',
                canProduce: true,
                canSell: true,
                salePrice: 30,
              },
            },
          ],
        }}
        totals={null}
        revisions={[revision]}
      />,
    );
    await user.click(screen.getByRole('tab', { name: 'Rendimento' }));
    expect(screen.getByText('Valor econômico')).toBeInTheDocument();
    expect(screen.getByText('Bolo de cenoura')).toBeInTheDocument();
    expect(
      screen.queryByText(
        'Sem SKU de saída: ficha não pode abrir lote; apenas simulação',
      ),
    ).not.toBeInTheDocument();
    unmount();

    render(
      <RevisionView
        revision={{ ...revision, allocationMethod: 'WEIGHT_OR_QUANTITY', outputs: [] }}
        totals={null}
        revisions={[revision]}
      />,
    );
    await user.click(screen.getByRole('tab', { name: 'Rendimento' }));
    expect(
      screen.getByText(
        'Sem SKU de saída: ficha não pode abrir lote; apenas simulação',
      ),
    ).toBeInTheDocument();
  });
});
