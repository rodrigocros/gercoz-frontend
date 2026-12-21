import { render, screen } from '@testing-library/react';
import DeviationsSection from './deviations-section';
import { formatDateTime } from '@/lib/datetime';
import type {
  ProductionOrderDetail,
  ProductionOrderDeviation,
} from '@/types/production';

const baseOrder: ProductionOrderDetail = {
  id: 'order-1',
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
  consumptions: [],
  controls: [],
  summary: {
    plannedWeight: 3.6,
    plannedPortions: 24,
    actualWeight: null,
    actualPortions: null,
    rejectedPortions: null,
    conformingPortions: null,
    adherence: null,
    deviationPortions: null,
    usefulWeight: 3,
    costPerKgUseful: null,
    costAssignedToPortions: null,
    leftoverWeight: null,
    leftoverValue: 0,
    costTotal: 30,
    costComplete: true,
    missingPrices: [],
    costPerPortion: null,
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

describe('DeviationsSection', () => {
  it('lista os desvios do lote com link', () => {
    render(<DeviationsSection order={{ ...baseOrder, deviations: [DEV] }} />);
    expect(screen.getByText('Desvios do lote')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'DV-2026-0001' })).toHaveAttribute(
      'href',
      '/desvios/dev-1',
    );
    expect(screen.getByText('Aberto')).toBeInTheDocument();
    expect(screen.getByText('Alta')).toBeInTheDocument();
    expect(screen.getByText('Temperatura acima do limite')).toBeInTheDocument();
    expect(
      screen.getByText(`Aberto em ${formatDateTime(DEV.openedAt)}`),
    ).toBeInTheDocument();
  });

  it('oferece abrir desvio já vinculado ao lote', () => {
    render(<DeviationsSection order={{ ...baseOrder, deviations: [DEV] }} />);
    expect(screen.getByRole('link', { name: 'Abrir desvio' })).toHaveAttribute(
      'href',
      '/desvios?novo=1&orderId=order-1',
    );
  });

  it('mostra estado vazio quando o array existe mas está vazio', () => {
    render(<DeviationsSection order={{ ...baseOrder, deviations: [] }} />);
    expect(screen.getByText('Nenhum desvio registrado.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir desvio' })).toHaveAttribute(
      'href',
      '/desvios?novo=1&orderId=order-1',
    );
  });

  it('não renderiza nada quando o detalhe não traz desvios (COOK)', () => {
    const { container } = render(<DeviationsSection order={baseOrder} />);
    expect(container).toBeEmptyDOMElement();
  });
});
