import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import PlanningDialog from './planning-dialog';
import {
  useCalculateProductionPreview,
  useUpdateProductionOrder,
} from '@/hooks/use-production';
import type { ProductionOrderDetail } from '@/types/production';

jest.mock('@/hooks/use-production', () => ({
  useUpdateProductionOrder: jest.fn(),
  useCalculateProductionPreview: jest.fn(),
}));

const mockUpdate = jest.fn();
const mockPreview = jest.fn();

const detail: ProductionOrderDetail = {
  id: 'o1',
  restaurantId: 'r1',
  code: 'LOTE-1',
  status: 'PLANNED',
  sheetRevisionId: 'rev-1',
  plannedWeight: null,
  plannedPortions: null,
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
  version: 3,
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
  consumptions: [],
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
    missingPrices: ['Farinha'],
    costPerPortion: 1.82,
  },
};

beforeEach(() => {
  jest.clearAllMocks();
  (useUpdateProductionOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockUpdate,
    isPending: false,
  });
  (useCalculateProductionPreview as jest.Mock).mockReturnValue({
    mutateAsync: mockPreview,
    isPending: false,
  });
});

describe('PlanningDialog', () => {
  it('envia a versão corrente e os campos preenchidos', async () => {
    const user = userEvent.setup();
    render(<PlanningDialog order={detail} open onOpenChange={jest.fn()} />);
    await user.clear(screen.getByLabelText('Porções planejadas'));
    await user.type(screen.getByLabelText('Porções planejadas'), '30');
    await user.type(screen.getByLabelText('Custo de embalagem'), '1,5');
    await user.click(screen.getByRole('button', { name: 'Salvar planejamento' }));
    expect(mockUpdate).toHaveBeenCalledWith({
      id: 'o1',
      version: 3,
      plannedPortions: 30,
      packagingCost: 1.5,
    });
  });

  it('em 409 mantém o diálogo aberto e avisa', async () => {
    mockUpdate.mockRejectedValue({
      response: {
        data: { message: 'Lote alterado por outro usuário' },
        status: 409,
      },
    });
    const onOpenChange = jest.fn();
    const user = userEvent.setup();
    render(<PlanningDialog order={detail} open onOpenChange={onOpenChange} />);
    await user.type(screen.getByLabelText('Porções planejadas'), '30');
    await user.click(screen.getByRole('button', { name: 'Salvar planejamento' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Lote alterado por outro usuário',
    );
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});


describe('PlanningDialog — prévia da meta', () => {
  it('calcula a prévia com a meta escolhida e mostra custo/kg, custo/porção e sobra', async () => {
    mockPreview.mockResolvedValue({
      targetUseful: 4.5, usefulWeight: 4.5, scale: 1.25, yieldMode: 'FORMULATION',
      yieldWeight: 3.6, yieldUnit: 'KG', standardPortion: 150, portionUnit: 'G',
      plannedPortions: 30, leftover: 0, leftoverValue: 0, costTotal: 50,
      costComplete: true, costPerKgUseful: 50 / 4.5, costAssignedToPortions: 50,
      costPerPortion: 50 / 30, packagingCost: 6.25, otherCosts: 2.5,
      purchaseNeeds: [], missingPrices: [], items: [],
    });
    const user = userEvent.setup();
    render(<PlanningDialog order={detail} open onOpenChange={jest.fn()} />);
    await user.clear(screen.getByLabelText('Porções planejadas'));
    await user.type(screen.getByLabelText('Porções planejadas'), '30');
    await user.click(screen.getByRole('button', { name: 'Calcular prévia da meta' }));
    expect(mockPreview).toHaveBeenCalledWith({
      revisionId: 'rev-1', plannedPortions: 30,
    });
    expect(await screen.findByText('Custo/kg útil')).toBeInTheDocument();
    expect(screen.getByText('Sobra (valor)')).toBeInTheDocument();
  });

  it('aplica override de custos editados na prévia', async () => {
    mockPreview.mockResolvedValue({
      targetUseful: 4.5, usefulWeight: 4.5, scale: 1.25, yieldMode: 'FORMULATION',
      yieldWeight: 3.6, yieldUnit: 'KG', standardPortion: 150, portionUnit: 'G',
      plannedPortions: 30, leftover: 0, leftoverValue: 0, costTotal: 40,
      costComplete: true, costPerKgUseful: 40 / 4.5, costAssignedToPortions: 40,
      costPerPortion: 40 / 30, packagingCost: 5, otherCosts: 2,
      purchaseNeeds: [], missingPrices: [], items: [],
    });
    const user = userEvent.setup();
    render(<PlanningDialog order={detail} open onOpenChange={jest.fn()} />);
    await user.type(screen.getByLabelText('Porções planejadas'), '30');
    await user.type(screen.getByLabelText('Custo de embalagem'), '9');
    await user.click(screen.getByRole('button', { name: 'Calcular prévia da meta' }));
    expect((await screen.findAllByText('R$ 44,00')).length).toBeGreaterThan(0);
  });
});
