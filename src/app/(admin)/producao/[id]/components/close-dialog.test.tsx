import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import CloseDialog from './close-dialog';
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
  id: 'o1', restaurantId: 'r1', code: 'LOTE-1', status: 'IN_PROGRESS',
  sheetRevisionId: 'rev-1', plannedWeight: 3.6, plannedPortions: 24,
  actualWeight: null, actualPortions: null, rejectedPortions: null,
  leftoverWeight: null, leftoverDestination: null, packagingCost: null,
  otherCosts: null, equipment: null, program: null, gn: null, batches: null,
  shift: null, team: null, startAt: null, endAt: null, notes: null, version: 2,
  createdBy: 'u1', closedBy: null, closedAt: null,
  createdAt: '2026-12-09T08:00:00.000Z', updatedAt: '2026-12-09T08:00:00.000Z',
  sheet: { id: 'sh1', code: 'PROT-001', name: 'Peito de frango desfiado' },
  revision: {
    id: 'rev-1', revisionNumber: 1, status: 'APPROVED', yieldWeight: 3.6,
    yieldUnit: 'KG', standardPortion: 150, portionUnit: 'G',
    plannedPortions: 24, leftoverPolicy: 'ALL_TO_PORTIONS',
    approvedAt: '2026-12-01T00:00:00.000Z',
  },
  consumptions: [],
  controls: [],
  summary: {
    plannedWeight: 3.6, plannedPortions: 24, actualWeight: null,
    actualPortions: null, rejectedPortions: null, conformingPortions: null,
    adherence: null, deviationPortions: null, leftoverWeight: null,
    usefulWeight: 3, costPerKgUseful: null, costAssignedToPortions: null,
    leftoverValue: 0, costTotal: 30, costComplete: true, missingPrices: [],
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
  hasConsumption: true,
  hasDivergence: false,
  hasInsufficientStock: false,
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  (useCloseProductionOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockClose, isPending: false,
  });
  (useConsumptionPreview as jest.Mock).mockReturnValue({
    data: previewOf(), isLoading: false, isError: false, refetch: jest.fn(),
  });
});

describe('CloseDialog', () => {
  it('exige peso ou porções reais', async () => {
    const user = userEvent.setup();
    render(<CloseDialog order={order} open onOpenChange={jest.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent('Informe peso e porções reais');
    expect(mockClose).not.toHaveBeenCalled();
  });

  it('bloqueia rejeitadas acima das realizadas', async () => {
    const user = userEvent.setup();
    render(<CloseDialog order={order} open onOpenChange={jest.fn()} />);
    await user.type(screen.getByLabelText('Porções reais'), '22');
    await user.type(screen.getByLabelText('Porções rejeitadas'), '23');
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      screen.getByText('Porções rejeitadas não podem exceder as realizadas'),
    ).toBeInTheDocument();
    expect(mockClose).not.toHaveBeenCalled();
  });

  it('confirma e envia o fechamento', async () => {
    const user = userEvent.setup();
    render(<CloseDialog order={order} open onOpenChange={jest.fn()} />);
    await user.type(screen.getByLabelText('Peso real'), '3,6');
    await user.type(screen.getByLabelText('Porções reais'), '22');
    await user.type(screen.getByLabelText('Porções rejeitadas'), '1');
    await user.type(screen.getByLabelText('Destino da sobra'), 'Equipe');
    await user.type(screen.getByLabelText('Custo de embalagem'), '1,5');
    expect(screen.getByLabelText('Sobra calculada')).toHaveValue('0,3 kg');
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(mockClose).toHaveBeenCalledWith({
      id: 'o1', actualWeight: 3.6, actualPortions: 22, rejectedPortions: 1,
      leftoverDestination: 'Equipe', packagingCost: 1.5,
    });
  });

  it('em 409 mantém o diálogo e recarrega', async () => {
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
      <CloseDialog
        order={order}
        open
        onOpenChange={onOpenChange}
        onConflict={onConflict}
      />,
    );
    await user.type(screen.getByLabelText('Peso real'), '3,6');
    await user.type(screen.getByLabelText('Porções reais'), '22');
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Só é possível fechar um lote em andamento',
    );
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(onConflict).toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});


describe('CloseDialog — sobra calculada', () => {
  it('mostra erro e bloqueia quando a sobra é negativa', async () => {
    const user = userEvent.setup();
    render(<CloseDialog order={order} open onOpenChange={jest.fn()} />);
    await user.type(screen.getByLabelText('Peso real'), '3,6');
    await user.type(screen.getByLabelText('Porções reais'), '22');
    expect(screen.getByLabelText('Sobra calculada')).toHaveValue('0,3 kg');
    await user.clear(screen.getByLabelText('Porções reais'));
    await user.type(screen.getByLabelText('Porções reais'), '25');
    expect(screen.getByText('Sobra não pode ser negativa')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(mockClose).not.toHaveBeenCalled();
  });
});

describe('CloseDialog — consumo previsto', () => {
  it('bloqueia fechar com previsto e nenhum consumo registrado', () => {
    (useConsumptionPreview as jest.Mock).mockReturnValue({
      data: previewOf({
        items: [
          {
            ingredientId: 'ing-1',
            ingredientName: 'Peito de frango',
            unit: 'KG',
            plannedQuantity: 4,
            recordedQuantity: 0,
            currentStock: 10,
            projectedStock: null,
            sufficient: true,
            divergent: true,
          },
        ],
        hasConsumption: false,
        hasDivergence: true,
      }),
      isLoading: false,
      isError: false,
    });
    render(<CloseDialog order={order} open onOpenChange={jest.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Nenhum consumo registrado',
    );
    expect(screen.getByRole('button', { name: 'Fechar lote' })).toBeDisabled();
  });

  it('fecha lote sem previsto e sem consumo', async () => {
    (useConsumptionPreview as jest.Mock).mockReturnValue({
      data: previewOf({ items: [], hasConsumption: false }),
      isLoading: false,
      isError: false,
    });
    mockClose.mockResolvedValue({});
    const user = userEvent.setup();
    render(<CloseDialog order={order} open onOpenChange={jest.fn()} />);
    await user.type(screen.getByLabelText('Peso real'), '3,6');
    await user.type(screen.getByLabelText('Porções reais'), '22');
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(mockClose).toHaveBeenCalledWith({
      id: 'o1', actualWeight: 3.6, actualPortions: 22,
    });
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
    });
    mockClose.mockResolvedValue({});
    const user = userEvent.setup();
    render(<CloseDialog order={order} open onOpenChange={jest.fn()} />);

    expect(
      screen.getByText('Peito de frango: previsto 4 kg, registrado 3 kg'),
    ).toBeInTheDocument();
    const checkbox = screen.getByLabelText(
      'Confirmo fechar com consumo divergente do previsto',
    );
    expect(checkbox).not.toBeChecked();

    await user.type(screen.getByLabelText('Peso real'), '3,6');
    await user.type(screen.getByLabelText('Porções reais'), '22');
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(mockClose).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: 'Fechar' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Confirme o consumo divergente',
    );

    await user.click(checkbox);
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(mockClose).toHaveBeenCalledWith({
      id: 'o1',
      actualWeight: 3.6,
      actualPortions: 22,
      confirmDivergence: true,
    });
  });

  it('mostra custo atual e alerta de custo incompleto com insumos sem preço', () => {
    const incomplete: ProductionOrderDetail = {
      ...order,
      consumptions: [
        {
          id: 'c1',
          ingredientId: 'ing-1',
          ingredientName: 'Farinha',
          ingredientUnit: 'KG',
          sourceLot: null,
          quantity: 1,
          unit: 'KG',
          quantityInIngredientUnit: 1,
          unitPrice: 0,
          priceValidFrom: null,
          priceMissing: true,
          fromPlan: true,
          lineCost: 0,
          notes: 'Consumo previsto pela ficha',
        },
      ],
      summary: { ...order.summary, costComplete: false, missingPrices: ['ing-1'] },
    };
    render(<CloseDialog order={incomplete} open onOpenChange={jest.fn()} />);
    expect(
      screen.getByText('Custo atual dos consumos e custos do lote: R$ 30,00'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('O custo por kg/porção final é calculado ao fechar.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Custo incompleto/)).toHaveTextContent('Farinha');
    expect(screen.getByText(/Consumo registrado: 1 item/)).toBeInTheDocument();
  });
});

describe('CloseDialog — conflito de prévia', () => {
  it('em 409 recarrega lote e prévia de consumo', async () => {
    const refetch = jest.fn();
    (useConsumptionPreview as jest.Mock).mockReturnValue({
      data: previewOf(),
      isLoading: false,
      isError: false,
      refetch,
    });
    mockClose.mockRejectedValue({
      response: {
        data: { message: 'Consumo divergente do previsto' },
        status: 409,
      },
    });
    const onConflict = jest.fn();
    const user = userEvent.setup();
    render(
      <CloseDialog
        order={order}
        open
        onOpenChange={jest.fn()}
        onConflict={onConflict}
      />,
    );
    await user.type(screen.getByLabelText('Peso real'), '3,6');
    await user.type(screen.getByLabelText('Porções reais'), '22');
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Consumo divergente do previsto',
    );
    expect(onConflict).toHaveBeenCalled();
    expect(refetch).toHaveBeenCalled();
  });
});
