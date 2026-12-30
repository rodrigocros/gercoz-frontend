import userEvent from '@testing-library/user-event';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import CloseLotDialog from './close-lot-dialog';
import {
  fetchAllocationPreview,
  useAllocationPreview,
  useCloseProductionOrder,
  useConsumptionPreview,
} from '@/hooks/use-production';
import type {
  CloseAllocationPreview,
  ConsumptionPreview,
  ProductionOrderDetail,
} from '@/types/production';

jest.mock('@/hooks/use-production', () => ({
  fetchAllocationPreview: jest.fn(),
  useAllocationPreview: jest.fn(),
  useCloseProductionOrder: jest.fn(),
  useConsumptionPreview: jest.fn(),
}));

const mockClose = jest.fn();
const mockAllocationPreview = useAllocationPreview as jest.Mock;
const mockFetchAllocationPreview = fetchAllocationPreview as jest.Mock;

const order: ProductionOrderDetail = {
  id: 'o1',
  restaurantId: 'r1',
  code: 'LOTE-1',
  status: 'IN_PROGRESS',
  sheetRevisionId: 'rev-1',
  plannedWeight: 3.6,
  plannedPortions: 24,
  actualWeight: null,
  actualPortions: null,
  rejectedPortions: null,
  leftoverWeight: null,
  leftoverDestination: null,
  packagingCost: null,
  otherCosts: null,
  equipment: null,
  program: null,
  gn: null,
  batches: null,
  shift: null,
  team: null,
  startAt: null,
  endAt: null,
  notes: null,
  version: 2,
  createdBy: 'u1',
  closedBy: null,
  closedAt: null,
  createdAt: '2026-12-09T08:00:00.000Z',
  updatedAt: '2026-12-09T08:00:00.000Z',
  sheet: { id: 'sh1', code: 'PROT-001', name: 'Peito de frango desfiado' },
  revision: {
    id: 'rev-1',
    revisionNumber: 1,
    status: 'APPROVED',
    yieldWeight: 3.6,
    yieldUnit: 'KG',
    standardPortion: 150,
    portionUnit: 'G',
    plannedPortions: 24,
    leftoverPolicy: 'ALL_TO_PORTIONS',
    approvedAt: '2026-12-01T00:00:00.000Z',
  },
  consumptions: [
    {
      id: 'c1',
      ingredientId: 'ing-1',
      ingredientName: 'Peito de frango',
      ingredientUnit: 'KG',
      sourceLot: null,
      quantity: 4,
      unit: 'KG',
      quantityInIngredientUnit: 4,
      unitPrice: 10,
      priceValidFrom: '2026-12-01T00:00:00.000Z',
      priceMissing: false,
      fromPlan: true,
      lineCost: 40,
      notes: null,
    },
  ],
  controls: [],
  outputs: [
    {
      id: 'po-1',
      sheetOutputId: 'so-1',
      itemId: 'item-1',
      itemName: 'Arroz cozido',
      itemUnit: 'KG',
      sortOrder: 0,
      isPrimary: true,
      isByproduct: false,
      unit: 'KG',
      plannedQuantity: 8,
      goodQuantity: null,
      abnormalQuantity: 0,
      wasteQuantity: 0,
      specificUnitCost: 0,
      allocationValue: null,
      allocatedCost: null,
      abnormalLossCost: 0,
      wasteCost: 0,
      unitCost: null,
      stockLotId: null,
    },
    {
      id: 'po-2',
      sheetOutputId: 'so-2',
      itemId: 'item-2',
      itemName: 'Caldo',
      itemUnit: 'L',
      sortOrder: 1,
      isPrimary: false,
      isByproduct: true,
      unit: 'L',
      plannedQuantity: 2,
      goodQuantity: null,
      abnormalQuantity: 0,
      wasteQuantity: 0,
      specificUnitCost: 0,
      allocationValue: 5,
      allocatedCost: null,
      abnormalLossCost: 0,
      wasteCost: 0,
      unitCost: null,
      stockLotId: null,
    },
  ],
  wipCost: 40,
  isWip: true,
  summary: {
    plannedWeight: 3.6,
    plannedPortions: 24,
    actualWeight: null,
    actualPortions: null,
    rejectedPortions: null,
    conformingPortions: null,
    adherence: null,
    deviationPortions: null,
    leftoverWeight: null,
    usefulWeight: 3,
    costPerKgUseful: null,
    costAssignedToPortions: null,
    leftoverValue: 0,
    costTotal: 40,
    costComplete: true,
    missingPrices: [],
    costPerPortion: null,
  },
};

const previewOf = (
  overrides: Partial<ConsumptionPreview> = {},
): ConsumptionPreview => ({
  status: 'IN_PROGRESS',
  items: [
    {
      ingredientId: 'ing-1',
      ingredientName: 'Peito de frango',
      unit: 'KG',
      plannedQuantity: 4,
      recordedQuantity: 4,
      currentStock: 10,
      projectedStock: null,
      sufficient: true,
      divergent: false,
    },
  ],
  outputs: [
    {
      sheetOutputId: 'so-1',
      itemId: 'item-1',
      itemName: 'Arroz cozido',
      unit: 'KG',
      plannedQuantity: 8,
      isPrimary: true,
      isByproduct: false,
      estimatedCost: 32,
      estimatedUnitCost: 4,
    },
    {
      sheetOutputId: 'so-2',
      itemId: 'item-2',
      itemName: 'Caldo',
      unit: 'L',
      plannedQuantity: 2,
      isPrimary: false,
      isByproduct: true,
      estimatedCost: 8,
      estimatedUnitCost: 4,
    },
  ],
  hasConsumption: true,
  hasDivergence: false,
  hasInsufficientStock: false,
  ...overrides,
});

const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

const allocationPreviewOf = (
  overrides: Partial<CloseAllocationPreview> = {},
): CloseAllocationPreview => ({
  outputs: [
    {
      sheetOutputId: 'so-1',
      itemId: 'item-1',
      itemName: 'Arroz cozido',
      unit: 'KG',
      isPrimary: true,
      isByproduct: false,
      plannedQuantity: 8,
      goodQuantity: 7.5,
      abnormalQuantity: 0.5,
      wasteQuantity: 1,
      allocatedCost: 36,
      abnormalLossCost: 2,
      wasteCost: 4,
      unitCost: 4,
      goodCost: 30,
    },
    {
      sheetOutputId: 'so-2',
      itemId: 'item-2',
      itemName: 'Caldo',
      unit: 'L',
      isPrimary: false,
      isByproduct: true,
      plannedQuantity: 2,
      goodQuantity: 2,
      abnormalQuantity: 0,
      wasteQuantity: 0,
      allocatedCost: 8,
      abnormalLossCost: 0,
      wasteCost: 0,
      unitCost: 4,
      goodCost: 8,
    },
  ],
  totalCost: 44,
  costComplete: true,
  missingPrices: [],
  abnormalLossCost: 2,
  wasteCost: 4,
  totalAllocated: 44,
  ...overrides,
});

const allocationPreviewHook = (
  overrides: Partial<
    Omit<ReturnType<typeof useAllocationPreview>, 'error'> & {
      isLoading: boolean;
      isError: boolean;
      error: unknown;
    }
  > = {},
) => ({
  data: allocationPreviewOf(),
  isLoading: false,
  isError: false,
  error: null,
  refetch: jest.fn(),
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  (useCloseProductionOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockClose,
    isPending: false,
  });
  (useConsumptionPreview as jest.Mock).mockReturnValue({
    data: previewOf(),
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  });
  mockAllocationPreview.mockReturnValue(allocationPreviewHook());
  mockFetchAllocationPreview.mockResolvedValue(allocationPreviewOf());
});

describe('CloseLotDialog', () => {
  it('mostra campos por saída na unidade do SKU e custo final por saída', () => {
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    expect(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
    ).toHaveValue('');
    expect(
      screen.getByLabelText('Perda anormal (kg) — Arroz cozido'),
    ).toHaveValue('0');
    expect(
      screen.getByLabelText('Descarte (kg) — Arroz cozido'),
    ).toHaveValue('0');
    expect(
      screen.getByLabelText('Motivo/Observações — Arroz cozido'),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Custo final (boa): R$ 30,00 · R$ 4,00 / kg'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Custo final (boa): R$ 8,00 · R$ 4,00 / l'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Perda anormal: 0,5 kg · R$ 2,00'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Descarte: 1 kg · R$ 4,00'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Custo total do lote/)).toHaveTextContent(
      'R$ 44,00',
    );
  });

  it('atualiza o custo final por saída ao editar quantidades e custos', async () => {
    mockAllocationPreview.mockImplementation((_id, input) => {
      if (!input) {
        return allocationPreviewHook({ data: undefined });
      }
      const packaging = input.packagingCost ?? 0;
      const other = input.otherCosts ?? 0;
      const [first, second] = input.outputs;
      const good1 = round2(first.goodQuantity * 4 + packaging);
      const good2 = round2(second.goodQuantity * 4);
      const abnormal1 = round2((first.abnormalLossQuantity ?? 0) * 4);
      const waste1 = round2((first.wasteQuantity ?? 0) * 4);
      return allocationPreviewHook({
        data: allocationPreviewOf({
          outputs: [
            {
              ...allocationPreviewOf().outputs[0],
              goodQuantity: first.goodQuantity,
              abnormalQuantity: first.abnormalLossQuantity ?? 0,
              wasteQuantity: first.wasteQuantity ?? 0,
              goodCost: good1,
              unitCost: good1 / first.goodQuantity,
              abnormalLossCost: abnormal1,
              wasteCost: waste1,
              allocatedCost: round2(good1 + abnormal1 + waste1),
            },
            {
              ...allocationPreviewOf().outputs[1],
              goodQuantity: second.goodQuantity,
              goodCost: good2,
              unitCost: good2 / second.goodQuantity,
            },
          ],
          totalCost: round2(40 + packaging + other),
          totalAllocated: round2(good1 + good2 + abnormal1 + waste1),
          abnormalLossCost: abnormal1,
          wasteCost: waste1,
        }),
      });
    });
    const user = userEvent.setup();
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);

    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    const abnormal = screen.getByLabelText(
      'Perda anormal (kg) — Arroz cozido',
    );
    await user.clear(abnormal);
    await user.type(abnormal, '0,5');
    const waste = screen.getByLabelText('Descarte (kg) — Arroz cozido');
    await user.clear(waste);
    await user.type(waste, '1');
    await user.type(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
      '2',
    );

    await waitFor(
      () =>
        expect(mockAllocationPreview).toHaveBeenCalledWith(
          'o1',
          {
            outputs: [
              {
                sheetOutputId: 'so-1',
                goodQuantity: 7.5,
                abnormalLossQuantity: 0.5,
                wasteQuantity: 1,
              },
              { sheetOutputId: 'so-2', goodQuantity: 2 },
            ],
          },
          true,
        ),
      { timeout: 1500 },
    );
    expect(
      await screen.findByText('Custo final (boa): R$ 30,00 · R$ 4,00 / kg'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Perda anormal: 0,5 kg · R$ 2,00'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Descarte: 1 kg · R$ 4,00'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Custo final (boa): R$ 8,00 · R$ 4,00 / l'),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText('Custo de embalagem'), '1,5');
    await waitFor(
      () =>
        expect(mockAllocationPreview).toHaveBeenCalledWith(
          'o1',
          expect.objectContaining({ packagingCost: 1.5 }),
          true,
        ),
      { timeout: 1500 },
    );
    expect(
      await screen.findByText(
        'Custo final (boa): R$ 31,50 · R$ 4,20 / kg',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/Custo total do lote/)).toHaveTextContent(
      'R$ 41,50',
    );

    await user.type(screen.getByLabelText('Outros custos'), '2');
    await waitFor(
      () =>
        expect(mockAllocationPreview).toHaveBeenCalledWith(
          'o1',
          expect.objectContaining({ otherCosts: 2 }),
          true,
        ),
      { timeout: 1500 },
    );
    await waitFor(
      () =>
        expect(screen.getByText(/Custo total do lote/)).toHaveTextContent(
          'R$ 43,50',
        ),
      { timeout: 1500 },
    );

    const good2 = screen.getByLabelText('Quantidade boa (l) — Caldo');
    await user.clear(good2);
    await user.type(good2, '3');
    await waitFor(
      () =>
        expect(mockAllocationPreview).toHaveBeenCalledWith(
          'o1',
          expect.objectContaining({
            outputs: expect.arrayContaining([
              { sheetOutputId: 'so-2', goodQuantity: 3 },
            ]),
          }),
          true,
        ),
      { timeout: 1500 },
    );
    expect(
      await screen.findByText('Custo final (boa): R$ 12,00 · R$ 4,00 / l'),
    ).toBeInTheDocument();
  });

  it('mostra o resumo de custos final na confirmação de fechamento', async () => {
    mockClose.mockResolvedValue({});
    const user = userEvent.setup();
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
      '2',
    );
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      await screen.findByText(/Custo total: R\$ 44,00/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Arroz cozido: boa R\$ 30,00 · R\$ 4,00 \/ kg · perda anormal R\$ 2,00 · descarte R\$ 4,00/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(
        /Perda anormal: R\$ 2,00 · Descarte: R\$ 4,00/,
      ).length,
    ).toBeGreaterThanOrEqual(2);
  });

  it('aguarda a prévia fresca ao revisar e só abre a confirmação depois do sucesso', async () => {
    let resolvePreview!: (value: CloseAllocationPreview) => void;
    mockFetchAllocationPreview.mockImplementationOnce(
      () =>
        new Promise<CloseAllocationPreview>((resolve) => {
          resolvePreview = resolve;
        }),
    );
    const user = userEvent.setup();
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
      '2',
    );
    await user.type(screen.getByLabelText('Custo de embalagem'), '1,5');
    const reviewButton = screen.getByRole('button', { name: 'Fechar lote' });
    await user.click(reviewButton);
    expect(reviewButton).toBeDisabled();
    expect(
      screen.getByText('Calculando custo final para confirmar...'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/O lote não poderá mais receber consumo/),
    ).not.toBeInTheDocument();
    expect(mockFetchAllocationPreview).toHaveBeenCalledWith('o1', {
      packagingCost: 1.5,
      outputs: [
        { sheetOutputId: 'so-1', goodQuantity: 7.5 },
        { sheetOutputId: 'so-2', goodQuantity: 2 },
      ],
    });

    await act(async () => {
      resolvePreview(
        allocationPreviewOf({
          outputs: [
            {
              ...allocationPreviewOf().outputs[0],
              goodCost: 31.5,
              unitCost: 4.2,
            },
            allocationPreviewOf().outputs[1],
          ],
          totalCost: 45.5,
          totalAllocated: 45.5,
        }),
      );
    });
    expect(
      await screen.findByText(/Custo total: R\$ 45,50/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Arroz cozido: boa R\$ 31,50 · R\$ 4,20 \/ kg · perda anormal R\$ 2,00 · descarte R\$ 4,00/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Fechar' }),
    ).not.toBeDisabled();
  });

  it('bloqueia a confirmação e mostra erro quando a prévia fresca falha', async () => {
    mockFetchAllocationPreview.mockRejectedValueOnce({
      response: { data: { message: 'Falha ao calcular rateio' } },
    });
    const user = userEvent.setup();
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível calcular o custo final por saída: Falha ao calcular rateio',
    );
    expect(
      screen.queryByText(/O lote não poderá mais receber consumo/),
    ).not.toBeInTheDocument();
    expect(mockClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Fechar lote' }),
    ).not.toBeDisabled();
  });

  it('invalida a confirmação se os valores mudarem depois da prévia e bloqueia o envio', async () => {
    mockClose.mockResolvedValue({});
    const user = userEvent.setup();
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
      '2',
    );
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      await screen.findByText(/Custo total: R\$ 44,00/),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Custo de embalagem'), {
      target: { value: '2' },
    });
    expect(
      await screen.findByText(
        /Custo final indisponível para os valores atuais/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeDisabled();
    expect(mockClose).not.toHaveBeenCalled();
  });

  it('ignora resposta antiga quando os valores mudam durante o cálculo e exige nova revisão', async () => {
    let resolveFirst!: (value: CloseAllocationPreview) => void;
    let resolveSecond!: (value: CloseAllocationPreview) => void;
    mockFetchAllocationPreview
      .mockImplementationOnce(
        () =>
          new Promise<CloseAllocationPreview>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<CloseAllocationPreview>((resolve) => {
            resolveSecond = resolve;
          }),
      );
    const user = userEvent.setup();
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
      '2',
    );
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    await user.type(screen.getByLabelText('Custo de embalagem'), '1,5');
    await act(async () => {
      resolveFirst(allocationPreviewOf({ totalCost: 44, totalAllocated: 44 }));
    });
    expect(
      screen.queryByText(/O lote não poderá mais receber consumo/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Fechar lote' }),
    ).not.toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(mockFetchAllocationPreview).toHaveBeenLastCalledWith('o1', {
      packagingCost: 1.5,
      outputs: [
        { sheetOutputId: 'so-1', goodQuantity: 7.5 },
        { sheetOutputId: 'so-2', goodQuantity: 2 },
      ],
    });
    await act(async () => {
      resolveSecond(
        allocationPreviewOf({
          outputs: [
            {
              ...allocationPreviewOf().outputs[0],
              goodCost: 31.5,
              unitCost: 4.2,
            },
            allocationPreviewOf().outputs[1],
          ],
          totalCost: 45.5,
          totalAllocated: 45.5,
        }),
      );
    });
    expect(
      await screen.findByText(/Custo total: R\$ 45,50/),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Custo total: R\$ 44,00/),
    ).not.toBeInTheDocument();
  });

  it('descarta revisão pendente se o diálogo fechar antes da resposta e reabre limpo', async () => {
    let resolvePreview!: (value: CloseAllocationPreview) => void;
    mockFetchAllocationPreview.mockImplementationOnce(
      () =>
        new Promise<CloseAllocationPreview>((resolve) => {
          resolvePreview = resolve;
        }),
    );
    mockClose.mockResolvedValue({});
    const user = userEvent.setup();
    const onOpenChange = jest.fn();
    const { rerender } = render(
      <CloseLotDialog order={order} open onOpenChange={onOpenChange} />,
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
      '2',
    );
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      screen.getByText('Calculando custo final para confirmar...'),
    ).toBeInTheDocument();

    rerender(
      <CloseLotDialog order={order} open={false} onOpenChange={onOpenChange} />,
    );
    await act(async () => {
      resolvePreview(
        allocationPreviewOf({ totalCost: 99, totalAllocated: 99 }),
      );
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(/O lote não poderá mais receber consumo/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Fechar' })).not.toBeInTheDocument();
    expect(mockClose).not.toHaveBeenCalled();

    rerender(
      <CloseLotDialog order={order} open onOpenChange={onOpenChange} />,
    );
    expect(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
    ).toHaveValue('');
    expect(screen.queryByText(/O lote não poderá mais receber consumo/)).not.toBeInTheDocument();
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
      '2',
    );
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      await screen.findByText(/Custo total: R\$ 44,00/),
    ).toBeInTheDocument();
  });

  it('descarta revisão pendente quando o lote deixa de estar em andamento', async () => {
    let resolvePreview!: (value: CloseAllocationPreview) => void;
    mockFetchAllocationPreview.mockImplementationOnce(
      () =>
        new Promise<CloseAllocationPreview>((resolve) => {
          resolvePreview = resolve;
        }),
    );
    const user = userEvent.setup();
    const onOpenChange = jest.fn();
    const { rerender } = render(
      <CloseLotDialog order={order} open onOpenChange={onOpenChange} />,
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
      '2',
    );
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    rerender(
      <CloseLotDialog
        order={{ ...order, status: 'CLOSED' }}
        open
        onOpenChange={onOpenChange}
      />,
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    await act(async () => {
      resolvePreview(allocationPreviewOf());
    });
    expect(
      screen.queryByRole('dialog', { name: 'Fechar lote?' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Fechar' })).not.toBeInTheDocument();
    expect(mockClose).not.toHaveBeenCalled();
  });

  it('não dispara a prévia com debounce ao revisar explicitamente', async () => {
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    fireEvent.change(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      { target: { value: '7,5' } },
    );
    fireEvent.change(screen.getByLabelText('Quantidade boa (l) — Caldo'), {
      target: { value: '2' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Fechar lote' }));
    });
    expect(
      await screen.findByText(/O lote não poderá mais receber consumo/),
    ).toBeInTheDocument();
    expect(mockFetchAllocationPreview).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(
      mockAllocationPreview.mock.calls.some((call) => call[1] !== null),
    ).toBe(false);
  });

  it('envia custos zerados na prévia ao limpá-los e resume o custo sem eles', async () => {
    mockClose.mockResolvedValue({});
    mockFetchAllocationPreview.mockImplementationOnce(
      (_id: string, input: { packagingCost?: number; otherCosts?: number }) => {
        const packaging = input.packagingCost ?? 10;
        const other = input.otherCosts ?? 5;
        const total = round2(40 + packaging + other);
        return Promise.resolve(
          allocationPreviewOf({
            outputs: [
              { ...allocationPreviewOf().outputs[0], goodCost: 32 },
              allocationPreviewOf().outputs[1],
            ],
            totalCost: total,
            totalAllocated: total,
          }),
        );
      },
    );
    const user = userEvent.setup();
    const richOrder: ProductionOrderDetail = {
      ...order,
      packagingCost: 10,
      otherCosts: 5,
    };
    render(<CloseLotDialog order={richOrder} open onOpenChange={jest.fn()} />);
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
      '2',
    );
    await user.clear(screen.getByLabelText('Custo de embalagem'));
    await user.clear(screen.getByLabelText('Outros custos'));
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      await screen.findByText(/Custo total: R\$ 40,00/),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Custo total: R\$ 55,00/),
    ).not.toBeInTheDocument();
    expect(mockFetchAllocationPreview).toHaveBeenCalledWith(
      'o1',
      expect.objectContaining({ packagingCost: 0, otherCosts: 0 }),
    );
  });

  it('restaura a prévia com debounce quando a revisão explícita falha', async () => {
    mockFetchAllocationPreview.mockRejectedValueOnce({
      response: { data: { message: 'Falha ao calcular rateio' } },
    });
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    fireEvent.change(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      { target: { value: '7,5' } },
    );
    fireEvent.change(screen.getByLabelText('Quantidade boa (l) — Caldo'), {
      target: { value: '2' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Fechar lote' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível calcular o custo final por saída: Falha ao calcular rateio',
    );
    await waitFor(
      () =>
        expect(
          mockAllocationPreview.mock.calls.some((call) => call[1] !== null),
        ).toBe(true),
      { timeout: 1500 },
    );
  });

  it('envia limpeza explícita de custos, destino e observações ao fechar', async () => {
    mockClose.mockResolvedValue({});
    const user = userEvent.setup();
    const richOrder: ProductionOrderDetail = {
      ...order,
      packagingCost: 10,
      otherCosts: 5,
      leftoverDestination: 'Equipe',
      notes: 'Observação antiga',
    };
    render(<CloseLotDialog order={richOrder} open onOpenChange={jest.fn()} />);
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
      '2',
    );
    for (const label of [
      'Custo de embalagem',
      'Outros custos',
      'Destino da sobra',
      'Observações do lote',
    ]) {
      await user.clear(screen.getByLabelText(label));
    }
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      await screen.findByText(/O lote não poderá mais receber consumo/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(mockClose).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'o1',
        packagingCost: 0,
        otherCosts: 0,
        leftoverDestination: '',
        notes: '',
      }),
    );
  });

  it('exibe fallback quando a prévia de rateio falha', () => {
    mockAllocationPreview.mockReturnValue(
      allocationPreviewHook({
        data: undefined,
        isError: true,
        error: { response: { data: { message: 'Falha no rateio' } } },
      }),
    );
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    expect(
      screen.getByText(
        /Não foi possível calcular o custo final por saída: Falha no rateio/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Custo final \(boa\)/),
    ).not.toBeInTheDocument();
  });

  it('fecha com 2 saídas enviando outputs[] e segrega perda e descarte', async () => {
    mockClose.mockResolvedValue({});
    const onOpenChange = jest.fn();
    const user = userEvent.setup();
    render(
      <CloseLotDialog order={order} open onOpenChange={onOpenChange} />,
    );

    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '7,5',
    );
    const abnormal = screen.getByLabelText(
      'Perda anormal (kg) — Arroz cozido',
    );
    await user.clear(abnormal);
    await user.type(abnormal, '0,5');
    const waste = screen.getByLabelText('Descarte (kg) — Arroz cozido');
    await user.clear(waste);
    await user.type(waste, '1');
    await user.type(
      screen.getByLabelText('Motivo/Observações — Arroz cozido'),
      'Queimou no fundo',
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
      '2',
    );
    await user.type(screen.getByLabelText('Custo de embalagem'), '1,5');

    expect(screen.getByText(/boa 7,5 kg/)).toBeInTheDocument();
    expect(screen.getByText(/perda anormal 0,5 kg/)).toBeInTheDocument();
    expect(screen.getByText(/descarte 1 kg/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      await screen.findByText(/O lote não poderá mais receber consumo/),
    ).toBeInTheDocument();
    expect(mockFetchAllocationPreview).toHaveBeenCalledWith('o1', {
      packagingCost: 1.5,
      outputs: [
        {
          sheetOutputId: 'so-1',
          goodQuantity: 7.5,
          abnormalLossQuantity: 0.5,
          wasteQuantity: 1,
        },
        { sheetOutputId: 'so-2', goodQuantity: 2 },
      ],
    });
    await user.click(screen.getByRole('button', { name: 'Fechar' }));

    expect(mockClose).toHaveBeenCalledWith({
      id: 'o1',
      packagingCost: 1.5,
      outputs: [
        {
          sheetOutputId: 'so-1',
          goodQuantity: 7.5,
          abnormalLossQuantity: 0.5,
          wasteQuantity: 1,
          notes: 'Queimou no fundo',
        },
        { sheetOutputId: 'so-2', goodQuantity: 2 },
      ],
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('bloqueia perda total sem quantidade boa e não envia requisição', async () => {
    const user = userEvent.setup();
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    const abnormal = screen.getByLabelText(
      'Perda anormal (kg) — Arroz cozido',
    );
    await user.clear(abnormal);
    await user.type(abnormal, '8');
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Informe ao menos uma quantidade boa produzida; se houve perda total, cancele o lote e registre a perda.',
    );
    expect(mockClose).not.toHaveBeenCalled();
  });

  it('valida números negativos e inválidos por saída', async () => {
    const user = userEvent.setup();
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '8',
    );
    const abnormal = screen.getByLabelText(
      'Perda anormal (kg) — Arroz cozido',
    );
    await user.clear(abnormal);
    await user.type(abnormal, '-1');
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      screen.getByText('Perda anormal não pode ser negativa'),
    ).toBeInTheDocument();
    expect(mockClose).not.toHaveBeenCalled();
  });

  it('exige confirmar divergência e envia confirmDivergence', async () => {
    (useConsumptionPreview as jest.Mock).mockReturnValue({
      data: previewOf({
        items: [
          {
            ingredientId: 'ing-1',
            ingredientName: 'Peito de frango',
            unit: 'KG',
            plannedQuantity: 4,
            recordedQuantity: 3,
            currentStock: 10,
            projectedStock: null,
            sufficient: true,
            divergent: true,
          },
        ],
        hasConsumption: true,
        hasDivergence: true,
      }),
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    mockClose.mockResolvedValue({});
    const user = userEvent.setup();
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);

    expect(
      screen.getByText('Peito de frango: previsto 4 kg, registrado 3 kg'),
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '8',
    );
    await user.type(screen.getByLabelText('Quantidade boa (l) — Caldo'), '2');
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(mockClose).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Confirme o consumo divergente',
    );

    await user.click(
      screen.getByLabelText('Confirmo fechar com consumo divergente do previsto'),
    );
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      await screen.findByText(/O lote não poderá mais receber consumo/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(mockClose).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'o1', confirmDivergence: true }),
    );
  });

  it('em 409 mantém o diálogo, exibe a mensagem e recarrega lote e prévia', async () => {
    const refetch = jest.fn();
    (useConsumptionPreview as jest.Mock).mockReturnValue({
      data: previewOf(),
      isLoading: false,
      isError: false,
      refetch,
    });
    mockClose.mockRejectedValue({
      response: {
        data: { message: 'Só é possível fechar um lote em andamento' },
        status: 409,
      },
    });
    const onConflict = jest.fn();
    const onOpenChange = jest.fn();
    const user = userEvent.setup();
    render(
      <CloseLotDialog
        order={order}
        open
        onOpenChange={onOpenChange}
        onConflict={onConflict}
      />,
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '8',
    );
    await user.type(screen.getByLabelText('Quantidade boa (l) — Caldo'), '2');
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      await screen.findByText(/O lote não poderá mais receber consumo/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Só é possível fechar um lote em andamento',
    );
    expect(onConflict).toHaveBeenCalled();
    expect(refetch).toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it('fecha o diálogo quando o lote deixa de estar em andamento', async () => {
    const onOpenChange = jest.fn();
    const { rerender } = render(
      <CloseLotDialog order={order} open onOpenChange={onOpenChange} />,
    );
    expect(onOpenChange).not.toHaveBeenCalled();
    rerender(
      <CloseLotDialog
        order={{ ...order, status: 'CLOSED' }}
        open
        onOpenChange={onOpenChange}
      />,
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('reinicia o formulário quando o lote ou o snapshot das saídas muda', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <CloseLotDialog order={order} open onOpenChange={jest.fn()} />,
    );
    await user.type(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
      '5',
    );
    expect(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
    ).toHaveValue('5');
    rerender(
      <CloseLotDialog
        order={{
          ...order,
          outputs: [
            { ...order.outputs![0], plannedQuantity: 9 },
            order.outputs![1],
          ],
        }}
        open
        onOpenChange={jest.fn()}
      />,
    );
    expect(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
    ).toHaveValue('');
  });

  it('mostra custo incompleto com insumos sem preço', () => {
    const incomplete: ProductionOrderDetail = {
      ...order,
      consumptions: [
        {
          ...order.consumptions![0],
          ingredientName: 'Farinha',
          unitPrice: 0,
          priceMissing: true,
          lineCost: 0,
        },
      ],
      summary: {
        ...order.summary,
        costComplete: false,
        missingPrices: ['ing-1'],
      },
    };
    render(
      <CloseLotDialog order={incomplete} open onOpenChange={jest.fn()} />,
    );
    expect(screen.getByText(/Custo incompleto/)).toHaveTextContent('Farinha');
  });

  it('bloqueia fechar com previsto e nenhum consumo registrado', () => {
    (useConsumptionPreview as jest.Mock).mockReturnValue({
      data: previewOf({ hasConsumption: false, hasDivergence: true }),
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Nenhum consumo registrado',
    );
    expect(screen.getByRole('button', { name: 'Fechar lote' })).toBeDisabled();
  });
});
