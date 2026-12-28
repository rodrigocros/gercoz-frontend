import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import StartDialog from './start-dialog';
import {
  useConsumptionPreview,
  useStartProductionOrder,
} from '@/hooks/use-production';
import type {
  ConsumptionPreview,
  ProductionOrderDetail,
} from '@/types/production';

jest.mock('@/hooks/use-production', () => ({
  useStartProductionOrder: jest.fn(),
  useConsumptionPreview: jest.fn(),
}));

const mockStart = jest.fn();

const order: ProductionOrderDetail = {
  id: 'o1', restaurantId: 'r1', code: 'LOTE-1', status: 'PLANNED',
  sheetRevisionId: 'rev-1', plannedWeight: 3.6, plannedPortions: 24,
  actualWeight: null, actualPortions: null, rejectedPortions: null,
  leftoverWeight: null, leftoverDestination: null, packagingCost: null,
  otherCosts: null, equipment: null, program: null, gn: null, batches: null,
  shift: null, team: null, startAt: null, endAt: null, notes: null, version: 1,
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
    leftoverValue: 0, costTotal: 0, costComplete: true, missingPrices: [],
    costPerPortion: null,
  },
};

const preview = (
  overrides: Partial<ConsumptionPreview> = {},
): ConsumptionPreview => ({
  status: 'PLANNED',
  items: [
    {
      ingredientId: 'ing-1',
      ingredientName: 'Arroz',
      unit: 'KG',
      plannedQuantity: 4,
      recordedQuantity: 0,
      currentStock: 10,
      projectedStock: 6,
      sufficient: true,
      divergent: true,
    },
  ],
  hasConsumption: false,
  hasDivergence: true,
  hasInsufficientStock: false,
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  (useStartProductionOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockStart,
    isPending: false,
  });
  (useConsumptionPreview as jest.Mock).mockReturnValue({
    data: preview(),
    isLoading: false,
    isError: false,
  });
});

describe('StartDialog', () => {
  it('mostra previsto, saldo atual e saldo após e inicia o lote', async () => {
    const user = userEvent.setup();
    const onOpenChange = jest.fn();
    mockStart.mockResolvedValue({});
    render(
      <StartDialog order={order} open onOpenChange={onOpenChange} />,
    );

    expect(useConsumptionPreview).toHaveBeenCalledWith('o1', true);
    expect(screen.getByText('Arroz')).toBeInTheDocument();
    expect(screen.getByText('4 kg')).toBeInTheDocument();
    expect(screen.getByText('10 kg')).toBeInTheDocument();
    expect(screen.getByText('6 kg')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Ao iniciar, os insumos previstos serão baixados do estoque conforme a ficha.',
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Iniciar lote' }));
    expect(mockStart).toHaveBeenCalledWith('o1');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('bloqueia iniciar quando falta estoque e lista os insumos', async () => {
    (useConsumptionPreview as jest.Mock).mockReturnValue({
      data: preview({
        items: [
          {
            ingredientId: 'ing-1',
            ingredientName: 'Arroz',
            unit: 'KG',
            plannedQuantity: 4,
            recordedQuantity: 0,
            currentStock: 2,
            projectedStock: -2,
            sufficient: false,
            divergent: true,
          },
        ],
        hasInsufficientStock: true,
      }),
      isLoading: false,
      isError: false,
    });
    const user = userEvent.setup();
    render(<StartDialog order={order} open onOpenChange={jest.fn()} />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Estoque insuficiente para iniciar: Arroz',
    );
    await user.click(screen.getByRole('button', { name: 'Iniciar lote' }));
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('mostra carregando enquanto a prévia não chega', () => {
    (useConsumptionPreview as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    });
    render(<StartDialog order={order} open onOpenChange={jest.fn()} />);
    expect(screen.getByText('Carregando prévia...')).toBeInTheDocument();
  });

  it('em 409 mostra a mensagem e recarrega o lote', async () => {
    mockStart.mockRejectedValue({
      response: {
        data: { message: 'Estoque insuficiente para iniciar o lote' },
        status: 409,
      },
    });
    const refetch = jest.fn();
    (useConsumptionPreview as jest.Mock).mockReturnValue({
      data: preview(),
      isLoading: false,
      isError: false,
      refetch,
    });
    const onConflict = jest.fn();
    const onOpenChange = jest.fn();
    const user = userEvent.setup();
    render(
      <StartDialog
        order={order}
        open
        onOpenChange={onOpenChange}
        onConflict={onConflict}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Iniciar lote' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Estoque insuficiente para iniciar o lote',
    );
    expect(onConflict).toHaveBeenCalled();
    expect(refetch).toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it('inicia lote sem insumos previstos', async () => {
    (useConsumptionPreview as jest.Mock).mockReturnValue({
      data: preview({
        items: [],
        hasDivergence: false,
      }),
      isLoading: false,
      isError: false,
    });
    mockStart.mockResolvedValue({});
    const user = userEvent.setup();
    render(<StartDialog order={order} open onOpenChange={jest.fn()} />);
    expect(
      screen.getByText('Nenhum insumo previsto para este lote.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Iniciar lote' }));
    expect(mockStart).toHaveBeenCalledWith('o1');
  });
});
