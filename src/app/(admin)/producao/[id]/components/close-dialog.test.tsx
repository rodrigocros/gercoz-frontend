import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import CloseDialog from './close-dialog';
import { useCloseProductionOrder } from '@/hooks/use-production';
import type { ProductionOrderDetail } from '@/types/production';

jest.mock('@/hooks/use-production', () => ({
  useCloseProductionOrder: jest.fn(),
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

beforeEach(() => {
  jest.clearAllMocks();
  (useCloseProductionOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockClose, isPending: false,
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
