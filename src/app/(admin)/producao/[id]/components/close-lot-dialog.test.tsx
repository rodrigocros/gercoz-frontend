import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import CloseLotDialog from './close-lot-dialog';
import {
  useCloseProductionOrder,
  useConsumptionPreview,
} from '@/hooks/use-production';
import type {
  ConsumptionPreview,
  ProductionOrderDetail,
} from '@/types/production';

jest.mock('@/hooks/use-production', () => ({
  useCloseProductionOrder: jest.fn(),
  useConsumptionPreview: jest.fn(),
}));

const mockClose = jest.fn();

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
});

describe('CloseLotDialog', () => {
  it('mostra campos por saída na unidade do SKU e custos estimados do backend', () => {
    render(<CloseLotDialog order={order} open onOpenChange={jest.fn()} />);
    expect(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Perda anormal (kg) — Arroz cozido'),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Descarte (kg) — Arroz cozido'),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Motivo/Observações — Arroz cozido'),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Quantidade boa (l) — Caldo'),
    ).toBeInTheDocument();
    expect(screen.getByText(/R\$ 32,00/)).toBeInTheDocument();
    expect(screen.getAllByText(/R\$ 4,00/)).toHaveLength(2);
    expect(screen.getByText(/estimado/i)).toBeInTheDocument();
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
    await user.type(
      screen.getByLabelText('Perda anormal (kg) — Arroz cozido'),
      '0,5',
    );
    await user.type(
      screen.getByLabelText('Descarte (kg) — Arroz cozido'),
      '1',
    );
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
    await user.type(
      screen.getByLabelText('Perda anormal (kg) — Arroz cozido'),
      '8',
    );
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
    await user.type(
      screen.getByLabelText('Perda anormal (kg) — Arroz cozido'),
      '-1',
    );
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
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Só é possível fechar um lote em andamento',
    );
    expect(onConflict).toHaveBeenCalled();
    expect(refetch).toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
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
