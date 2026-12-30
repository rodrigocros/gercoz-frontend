import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import ProducaoDetalhePage from './page';
import {
  useProductionOrder,
  useCancelProductionOrder,
  useExportProductionOrderCsv,
} from '@/hooks/use-production';
import { useAuth } from '@/contexts/auth-context';
import { useParams } from 'next/navigation';
import type {
  ProductionOrderDetail,
  ProductionOrderDeviation,
} from '@/types/production';

jest.mock('@/hooks/use-production', () => ({
  useProductionOrder: jest.fn(),
  useCancelProductionOrder: jest.fn(),
  useExportProductionOrderCsv: jest.fn(),
}));

jest.mock('@/contexts/auth-context', () => ({ useAuth: jest.fn() }));
jest.mock('next/navigation', () => ({ useParams: jest.fn() }));

jest.mock('./components/planning-dialog', () => ({
  __esModule: true,
  default: ({ open }: { open: boolean }) => (open ? <div role="dialog" /> : null),
}));

jest.mock('./components/consumption-section', () => ({
  __esModule: true,
  default: () => <div data-testid="consumption" />,
}));
jest.mock('./components/controls-section', () => ({
  __esModule: true,
  default: () => <div data-testid="controls" />,
}));
jest.mock('./components/close-dialog', () => ({
  __esModule: true,
  default: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="fechar" /> : null,
}));
jest.mock('./components/close-lot-dialog', () => ({
  __esModule: true,
  default: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="fechar-lote" /> : null,
}));
jest.mock('./components/start-dialog', () => ({
  __esModule: true,
  default: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="iniciar" /> : null,
}));
jest.mock('./components/correct-dialog', () => ({
  __esModule: true,
  default: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="corrigir" /> : null,
}));

const mockRefetch = jest.fn();
const mockCancel = jest.fn();
const mockExport = jest.fn();

const detail: ProductionOrderDetail = {
  id: 'o1',
  restaurantId: 'r1',
  code: 'LOTE-1',
  status: 'PLANNED',
  sheetRevisionId: 'rev-1',
  plannedWeight: 3.6,
  plannedPortions: 24,
  actualWeight: 3,
  actualPortions: 22,
  rejectedPortions: 0,
  leftoverWeight: 0.2,
  leftoverDestination: 'Descartado',
  packagingCost: null,
  otherCosts: null,
  equipment: null,
  program: null,
  gn: null,
  batches: null,
  shift: null,
  team: null,
  startAt: '2026-12-10T08:00:00.000Z',
  endAt: null,
  notes: null,
  version: 3,
  createdBy: 'u1',
  closedBy: null,
  closedAt: null,
  createdAt: '2026-12-09T08:00:00.000Z',
  updatedAt: '2026-12-09T08:00:00.000Z',
  sheet: {
    id: 'sh1',
    code: 'PROT-001',
    name: 'Peito de frango desfiado',
  },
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
      ingredientName: 'Farinha',
      ingredientUnit: 'KG',
      sourceLot: null,
      quantity: 1,
      unit: 'KG',
      quantityInIngredientUnit: 1,
      unitPrice: null,
      priceValidFrom: null,
      priceMissing: true,
      fromPlan: true,
      lineCost: null,
      notes: null,
    },
  ],
  controls: [],
  summary: {
    plannedWeight: 3.6,
    plannedPortions: 24,
    actualWeight: 3,
    actualPortions: 22,
    rejectedPortions: 0,
    conformingPortions: 22,
    adherence: 22 / 24,
    deviationPortions: -2,
    usefulWeight: 3,
    costPerKgUseful: null,
    costAssignedToPortions: null,
    leftoverWeight: 0.2,
    leftoverValue: 4,
    costTotal: 40,
    costComplete: false,
    missingPrices: ['ing-1'],
    costPerPortion: 1.82,
  },
};

const DEV: ProductionOrderDeviation = {
  id: 'dev-1',
  code: 'DV-2026-0001',
  status: 'OPEN',
  severity: 'HIGH',
  requirement: 'Temperatura acima do limite',
  openedAt: '2026-12-10T08:00:00.000Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  (useParams as jest.Mock).mockReturnValue({ id: 'o1' });
  (useAuth as jest.Mock).mockReturnValue({ user: { role: 'ADMIN' } });
  (useProductionOrder as jest.Mock).mockReturnValue({
    data: detail,
    isLoading: false,
    refetch: mockRefetch,
  });
  (useCancelProductionOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockCancel,
    isPending: false,
  });
  (useExportProductionOrderCsv as jest.Mock).mockReturnValue({
    mutateAsync: mockExport,
    isPending: false,
  });
});

describe('ProducaoDetalhePage', () => {
  it('mostra resumo, aviso de custo incompleto e ações de PLANNED', () => {
    render(<ProducaoDetalhePage />);
    expect(screen.getByText('LOTE-1')).toBeInTheDocument();
    expect(screen.getByText('91,7%')).toBeInTheDocument();
    expect(screen.getByText('-2')).toBeInTheDocument();
    expect(screen.getByText('Descartado')).toBeInTheDocument();
    expect(screen.getByText('Tudo em porções')).toBeInTheDocument();
    expect(screen.getByText(/Custo incompleto/)).toHaveTextContent(
      'Sem preço: Farinha',
    );
    expect(screen.queryByText(/ing-1/)).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Editar planejamento' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Iniciar' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Cancelar lote' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Exportar CSV' }),
    ).toBeInTheDocument();
  });

  it('em CLOSED ADMIN oferece exportar e corrigir', () => {
    (useProductionOrder as jest.Mock).mockReturnValue({
      data: { ...detail, status: 'CLOSED' }, isLoading: false,
    });
    render(<ProducaoDetalhePage />);
    expect(
      screen.getByRole('button', { name: 'Exportar CSV' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Corrigir lote' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Editar planejamento' }),
    ).not.toBeInTheDocument();
  });

  it('em CLOSED CHEF não vê corrigir', () => {
    (useAuth as jest.Mock).mockReturnValue({ user: { role: 'CHEF' } });
    (useProductionOrder as jest.Mock).mockReturnValue({
      data: { ...detail, status: 'CLOSED' }, isLoading: false,
    });
    render(<ProducaoDetalhePage />);
    expect(
      screen.queryByRole('button', { name: 'Corrigir lote' }),
    ).not.toBeInTheDocument();
  });

  it('em IN_PROGRESS oferece fechar e cancelar', () => {
    (useProductionOrder as jest.Mock).mockReturnValue({
      data: { ...detail, status: 'IN_PROGRESS' }, isLoading: false,
    });
    render(<ProducaoDetalhePage />);
    expect(
      screen.getByRole('button', { name: 'Fechar lote' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Cancelar lote' }),
    ).toBeInTheDocument();
  });

  it('abre o diálogo de fechamento', async () => {
    (useProductionOrder as jest.Mock).mockReturnValue({
      data: { ...detail, status: 'IN_PROGRESS' }, isLoading: false,
    });
    const user = userEvent.setup();
    render(<ProducaoDetalhePage />);
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      await screen.findByRole('dialog', { name: 'fechar' }),
    ).toBeInTheDocument();
  });

  it('abre o diálogo de correção', async () => {
    (useProductionOrder as jest.Mock).mockReturnValue({
      data: { ...detail, status: 'CLOSED' }, isLoading: false,
    });
    const user = userEvent.setup();
    render(<ProducaoDetalhePage />);
    await user.click(screen.getByRole('button', { name: 'Corrigir lote' }));
    expect(
      await screen.findByRole('dialog', { name: 'corrigir' }),
    ).toBeInTheDocument();
  });

  it('monta as seções de consumo e controles', () => {
    render(<ProducaoDetalhePage />);
    expect(screen.getByTestId('consumption')).toBeInTheDocument();
    expect(screen.getByTestId('controls')).toBeInTheDocument();
  });

  it('mostra a seção de desvios para ADMIN quando o detalhe traz desvios', () => {
    (useProductionOrder as jest.Mock).mockReturnValue({
      data: { ...detail, deviations: [DEV] },
      isLoading: false,
      refetch: mockRefetch,
    });
    render(<ProducaoDetalhePage />);
    expect(screen.getByText('Desvios do lote')).toBeInTheDocument();
  });

  it('não mostra a seção de desvios para COOK sem desvios no detalhe', () => {
    (useAuth as jest.Mock).mockReturnValue({ user: { role: 'COOK' } });
    render(<ProducaoDetalhePage />);
    expect(screen.queryByText('Desvios do lote')).not.toBeInTheDocument();
  });

  it('COOK não vê ações de escrita', () => {
    (useAuth as jest.Mock).mockReturnValue({ user: { role: 'COOK' } });
    render(<ProducaoDetalhePage />);
    expect(
      screen.queryByRole('button', { name: 'Iniciar' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Exportar CSV' }),
    ).toBeInTheDocument();
  });

  it('abre o diálogo de início', async () => {
    const user = userEvent.setup();
    render(<ProducaoDetalhePage />);
    await user.click(screen.getByRole('button', { name: 'Iniciar' }));
    expect(
      await screen.findByRole('dialog', { name: 'iniciar' }),
    ).toBeInTheDocument();
  });

  it('destaca WIP, custo WIP, saídas planejadas e perdas segregadas', () => {
    (useProductionOrder as jest.Mock).mockReturnValue({
      data: {
        ...detail,
        status: 'IN_PROGRESS',
        isWip: true,
        wipCost: 27,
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
        ],
        losses: [
          {
            id: 'loss-1',
            productionOutputId: 'po-1',
            itemId: 'item-1',
            itemName: 'Arroz cozido',
            kind: 'ABNORMAL_LOSS',
            quantity: 0.5,
            unit: 'KG',
            costValue: 5,
            reason: 'Queimou',
            createdBy: 'u1',
            createdAt: '2026-12-10T08:00:00.000Z',
          },
          {
            id: 'loss-2',
            productionOutputId: 'po-1',
            itemId: 'item-1',
            itemName: 'Arroz cozido',
            kind: 'WASTE',
            quantity: 1,
            unit: 'KG',
            costValue: 8,
            reason: 'Sobrou',
            createdBy: 'u1',
            createdAt: '2026-12-10T08:00:00.000Z',
          },
        ],
        summary: { ...detail.summary, costComplete: true },
      },
      isLoading: false,
      refetch: mockRefetch,
    });
    render(<ProducaoDetalhePage />);
    expect(screen.getByText('WIP')).toBeInTheDocument();
    expect(screen.getByText('Custo WIP')).toBeInTheDocument();
    expect(screen.getByText('R$ 27,00')).toBeInTheDocument();
    expect(screen.getByText('Custo completo.')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Saídas planejadas' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Arroz cozido').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('heading', { name: 'Perdas e descartes' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Perda anormal' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Descarte' })).toBeInTheDocument();
    expect(screen.getByText(/Queimou/)).toBeInTheDocument();
    expect(screen.getByText(/Sobrou/)).toBeInTheDocument();
  });

  it('em 409 no cancelamento exibe a mensagem e recarrega o lote', async () => {
    mockCancel.mockRejectedValue({
      response: {
        status: 409,
        data: { message: 'Lote alterado por outro usuário' },
      },
    });
    const user = userEvent.setup();
    render(<ProducaoDetalhePage />);
    await user.click(screen.getByRole('button', { name: 'Cancelar lote' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Lote alterado por outro usuário',
    );
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('abre o diálogo de fechamento por saídas quando o lote tem saídas', async () => {
    (useProductionOrder as jest.Mock).mockReturnValue({
      data: {
        ...detail,
        status: 'IN_PROGRESS',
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
        ],
      },
      isLoading: false,
      refetch: mockRefetch,
    });
    const user = userEvent.setup();
    render(<ProducaoDetalhePage />);
    await user.click(screen.getByRole('button', { name: 'Fechar lote' }));
    expect(
      await screen.findByRole('dialog', { name: 'fechar-lote' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'fechar' }),
    ).not.toBeInTheDocument();
  });

  it('abre o diálogo de planejamento', async () => {
    const user = userEvent.setup();
    render(<ProducaoDetalhePage />);
    await user.click(
      screen.getByRole('button', { name: 'Editar planejamento' }),
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});
