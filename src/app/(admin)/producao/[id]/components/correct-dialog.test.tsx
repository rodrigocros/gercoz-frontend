import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import CorrectDialog from './correct-dialog';
import { useCorrectProductionOrder } from '@/hooks/use-production';
import type { ProductionOrderDetail } from '@/types/production';

jest.mock('@/hooks/use-production', () => ({
  useCorrectProductionOrder: jest.fn(),
}));

const mockCorrect = jest.fn();

const order: ProductionOrderDetail = {
  id: 'o1', restaurantId: 'r1', code: 'LOTE-1', status: 'CLOSED',
  sheetRevisionId: 'rev-1', plannedWeight: 3.6, plannedPortions: 24,
  actualWeight: 3.6, actualPortions: 22, rejectedPortions: 0,
  leftoverWeight: 0.3, leftoverDestination: null, packagingCost: null,
  otherCosts: null, equipment: 'Forno 1', program: null, gn: null,
  batches: null, shift: null, team: null, startAt: null, endAt: null,
  notes: null, version: 4, createdBy: 'u1', closedBy: 'u1',
  closedAt: '2026-12-14T12:00:00.000Z',
  createdAt: '2026-12-09T08:00:00.000Z', updatedAt: '2026-12-14T12:00:00.000Z',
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
    plannedWeight: 3.6, plannedPortions: 24, actualWeight: 3.6,
    actualPortions: 22, rejectedPortions: 0, conformingPortions: 22,
    adherence: 0.9, deviationPortions: -2, leftoverWeight: 0.3,
    usefulWeight: 3, costPerKgUseful: null, costAssignedToPortions: null,
    leftoverValue: 0, costTotal: 30, costComplete: true, missingPrices: [],
    costPerPortion: 1.36,
  },
};

beforeEach(() => {
  jest.clearAllMocks();
  (useCorrectProductionOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockCorrect, isPending: false,
  });
});

describe('CorrectDialog', () => {
  it('pré-preenche os valores do lote fechado', () => {
    render(<CorrectDialog order={order} open onOpenChange={jest.fn()} />);
    expect(screen.getByLabelText('Peso real')).toHaveValue('3,6');
    expect(screen.getByLabelText('Equipamento')).toHaveValue('Forno 1');
    expect(screen.getByLabelText('Sobra calculada')).toHaveValue('0,3 kg');
    expect(
      screen.getByText(/mantém o lote fechado e grava a auditoria/i),
    ).toBeInTheDocument();
  });

  it('envia a versão corrente e os campos alterados', async () => {
    const user = userEvent.setup();
    render(<CorrectDialog order={order} open onOpenChange={jest.fn()} />);
    await user.clear(screen.getByLabelText('Peso real'));
    await user.type(screen.getByLabelText('Peso real'), '3,5');
    await user.click(screen.getByRole('button', { name: 'Salvar correção' }));
    expect(mockCorrect).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'o1', version: 4, actualWeight: 3.5 }),
    );
  });

  it('omite peso e porções inalterados e preserva a sobra', async () => {
    const user = userEvent.setup();
    render(<CorrectDialog order={order} open onOpenChange={jest.fn()} />);
    await user.type(screen.getByLabelText('Equipamento'), ' 2');
    await user.click(screen.getByRole('button', { name: 'Salvar correção' }));
    expect(mockCorrect).toHaveBeenCalledWith(
      expect.not.objectContaining({ actualWeight: expect.anything() }),
    );
    expect(mockCorrect.mock.calls[0][0]).not.toHaveProperty('actualPortions');
    expect(mockCorrect.mock.calls[0][0]).toMatchObject({
      id: 'o1', version: 4, equipment: 'Forno 1 2',
    });
  });

  it('anuncia o erro geral de validação', async () => {
    const user = userEvent.setup();
    render(<CorrectDialog order={order} open onOpenChange={jest.fn()} />);
    await user.clear(screen.getByLabelText('Peso real'));
    await user.clear(screen.getByLabelText('Porções reais'));
    await user.click(screen.getByRole('button', { name: 'Salvar correção' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Informe peso e porções reais',
    );
    expect(mockCorrect).not.toHaveBeenCalled();
  });

  it('em 409 recarrega e mantém o diálogo', async () => {
    mockCorrect.mockRejectedValue({
      response: {
        data: { message: 'Lote alterado por outro usuário' }, status: 409,
      },
    });
    const onConflict = jest.fn();
    const onOpenChange = jest.fn();
    const user = userEvent.setup();
    render(
      <CorrectDialog
        order={order}
        open
        onOpenChange={onOpenChange}
        onConflict={onConflict}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Salvar correção' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Lote alterado por outro usuário',
    );
    expect(onConflict).toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});

describe('CorrectDialog — saídas', () => {
  const closedWithOutputs: ProductionOrderDetail = {
    ...order,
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
        goodQuantity: 7.5,
        abnormalQuantity: 0.5,
        wasteQuantity: 1,
        specificUnitCost: 0,
        allocationValue: null,
        allocatedCost: 32,
        abnormalLossCost: 2,
        wasteCost: 4,
        unitCost: 4,
        stockLotId: 'lot-1',
      },
    ],
  };

  it('pré-preenche saídas e envia outputs[] sem peso/porções legados', async () => {
    mockCorrect.mockResolvedValue({});
    const user = userEvent.setup();
    render(
      <CorrectDialog
        order={closedWithOutputs}
        open
        onOpenChange={jest.fn()}
      />,
    );
    const good = screen.getByLabelText(
      'Quantidade boa (kg) — Arroz cozido',
    );
    expect(good).toHaveValue('7,5');
    expect(
      screen.getByLabelText('Perda anormal (kg) — Arroz cozido'),
    ).toHaveValue('0,5');
    expect(screen.getByLabelText('Descarte (kg) — Arroz cozido')).toHaveValue(
      '1',
    );
    await user.clear(good);
    await user.type(good, '8');
    await user.click(screen.getByRole('button', { name: 'Salvar correção' }));
    expect(mockCorrect).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'o1',
        version: 4,
        outputs: [
          {
            sheetOutputId: 'so-1',
            goodQuantity: 8,
            abnormalLossQuantity: 0.5,
            wasteQuantity: 1,
          },
        ],
      }),
    );
    expect(mockCorrect.mock.calls[0][0]).not.toHaveProperty('actualWeight');
  });

  it('bloqueia perda total sem quantidade boa', async () => {
    const user = userEvent.setup();
    render(
      <CorrectDialog
        order={closedWithOutputs}
        open
        onOpenChange={jest.fn()}
      />,
    );
    await user.clear(
      screen.getByLabelText('Quantidade boa (kg) — Arroz cozido'),
    );
    await user.click(screen.getByRole('button', { name: 'Salvar correção' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Informe ao menos uma quantidade boa produzida; se houve perda total, cancele o lote e registre a perda.',
    );
    expect(mockCorrect).not.toHaveBeenCalled();
  });
});
