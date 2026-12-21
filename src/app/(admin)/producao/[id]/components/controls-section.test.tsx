import userEvent from '@testing-library/user-event';
import { fireEvent, render, screen } from '@testing-library/react';
import ControlsSection from './controls-section';
import { useAddControl } from '@/hooks/use-production';
import type { ProductionOrderDetail } from '@/types/production';

jest.mock('@/hooks/use-production', () => ({ useAddControl: jest.fn() }));

const mockAdd = jest.fn();

const baseOrder: ProductionOrderDetail = {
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
  controls: [
    {
      id: 'ct1', orderId: 'o1', stepId: null, type: 'TEMPERATURE',
      measuredAt: new Date(2026, 11, 14, 10, 30).toISOString(),
      value: 4, unit: '°C', limitMin: 2, limitMax: 8, popRef: 'POP-1',
      operator: 'Ana', action: null, notes: null,
    },
    {
      id: 'ct2', orderId: 'o1', stepId: null, type: 'TEMPERATURE',
      measuredAt: new Date(2026, 11, 14, 11, 0).toISOString(),
      value: 12, unit: '°C', limitMin: 2, limitMax: 8, popRef: null,
      operator: null, action: null, notes: null,
    },
  ],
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
  (useAddControl as jest.Mock).mockReturnValue({
    mutateAsync: mockAdd, isPending: false,
  });
});

describe('ControlsSection', () => {
  it('lista em ordem cronológica e marca fora dos limites', () => {
    render(<ControlsSection order={baseOrder} />);
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('10:30');
    expect(items[1]).toHaveTextContent('11:00');
    expect(screen.getByText('Fora dos limites')).toBeInTheDocument();
  });

  it('registra controle convertendo datetime-local em ISO', async () => {
    const user = userEvent.setup();
    render(<ControlsSection order={baseOrder} />);
    fireEvent.change(screen.getByLabelText('Data e hora'), {
      target: { value: '2026-12-14T10:30' },
    });
    await user.type(screen.getByLabelText('Valor'), '4');
    await user.type(screen.getByLabelText('Unidade'), '°C');
    await user.type(screen.getByLabelText('Limite mínimo'), '2');
    await user.type(screen.getByLabelText('Limite máximo'), '8');
    await user.click(screen.getByRole('button', { name: 'Registrar controle' }));
    expect(mockAdd).toHaveBeenCalledWith({
      id: 'o1', type: 'TEMPERATURE',
      measuredAt: new Date('2026-12-14T10:30').toISOString(),
      value: 4, unit: '°C', limitMin: 2, limitMax: 8,
    });
  });

  it('bloqueia mínimo maior que o máximo sem chamar a API', async () => {
    const user = userEvent.setup();
    render(<ControlsSection order={baseOrder} />);
    fireEvent.change(screen.getByLabelText('Data e hora'), {
      target: { value: '2026-12-14T10:30' },
    });
    await user.type(screen.getByLabelText('Valor'), '4');
    await user.type(screen.getByLabelText('Unidade'), '°C');
    await user.type(screen.getByLabelText('Limite mínimo'), '9');
    await user.type(screen.getByLabelText('Limite máximo'), '8');
    await user.click(screen.getByRole('button', { name: 'Registrar controle' }));
    expect(
      screen.getByText('Limite mínimo não pode exceder o máximo'),
    ).toBeInTheDocument();
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('não oferece formulário fora de IN_PROGRESS', () => {
    render(<ControlsSection order={{ ...baseOrder, status: 'CLOSED' }} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(
      screen.queryByRole('button', { name: 'Registrar controle' }),
    ).not.toBeInTheDocument();
  });
});
