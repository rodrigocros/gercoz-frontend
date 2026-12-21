import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import NewLotForm from './new-lot-form';
import {
  useApprovedRevisions,
  useCalculateProductionPreview,
  useCreateProductionOrder,
} from '@/hooks/use-production';
import { useRouter } from 'next/navigation';

jest.mock('@/hooks/use-production', () => ({
  useApprovedRevisions: jest.fn(),
  useCalculateProductionPreview: jest.fn(),
  useCreateProductionOrder: jest.fn(),
}));

jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));

const mockPush = jest.fn();
const mockPreview = jest.fn();
const mockCreate = jest.fn();

const revisions = [
  {
    id: 'rev-1',
    revisionNumber: 1,
    sheetId: 'sheet-1',
    sheet: { id: 'sheet-1', code: 'PROT-001', name: 'Peito de frango' },
    yieldWeight: 3.6,
    yieldUnit: 'KG',
    standardPortion: 150,
    portionUnit: 'G',
    plannedPortions: 24,
    leftoverPolicy: 'ALL_TO_PORTIONS',
    approvedAt: '2026-12-12T00:00:00.000Z',
  },
];

type User = ReturnType<typeof userEvent.setup>;

const selectRevision = async (user: User) => {
  await user.click(screen.getByRole('combobox', { name: 'Revisão aprovada' }));
  await user.click(
    await screen.findByRole('option', {
      name: 'PROT-001 · Peito de frango — rev. 1',
    }),
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  (useApprovedRevisions as jest.Mock).mockReturnValue({ data: revisions });
  (useCalculateProductionPreview as jest.Mock).mockReturnValue({
    mutateAsync: mockPreview,
  });
  (useCreateProductionOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockCreate,
    isPending: false,
  });
});

describe('NewLotForm', () => {
  it('valida código e meta antes de criar', async () => {
    const user = userEvent.setup();
    render(<NewLotForm />);
    await user.clear(screen.getByLabelText('Código do lote'));
    await user.click(screen.getByRole('button', { name: 'Criar lote' }));
    expect(await screen.findByText('Informe o código do lote')).toBeInTheDocument();
    expect(screen.getByText('Escolha a revisão aprovada')).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('calcula a prévia de compra com a meta em porções', async () => {
    mockPreview.mockResolvedValue({
      targetUseful: 4.5, usefulWeight: 4.5, scale: 1.25,
      yieldMode: 'FORMULATION', yieldWeight: 3.6, yieldUnit: 'KG',
      standardPortion: 150, portionUnit: 'G', plannedPortions: 30,
      leftover: 0, leftoverValue: 0, costTotal: 10, costComplete: true,
      costPerKgUseful: 10 / 4.5, costAssignedToPortions: 10,
      costPerPortion: 0.4, packagingCost: 0, otherCosts: 0,
      purchaseNeeds: [
        { ingredientId: 'ing-1', ingredientName: 'Farinha', quantity: 2.5, unit: 'KG' },
      ],
      missingPrices: [], items: [],
    });
    const user = userEvent.setup();
    render(<NewLotForm />);
    await selectRevision(user);
    await user.clear(screen.getByLabelText('Porções'));
    await user.type(screen.getByLabelText('Porções'), '30');
    await user.click(
      screen.getByRole('button', { name: 'Calcular necessidade de compra' }),
    );
    expect(mockPreview).toHaveBeenCalledWith({
      revisionId: 'rev-1',
      plannedPortions: 30,
    });
    expect(await screen.findByText('Farinha')).toBeInTheDocument();
    expect(screen.getByText('2,5 kg')).toBeInTheDocument();
  });

  it('cria o lote e navega para a bancada', async () => {
    mockCreate.mockResolvedValue({ id: 'o1' });
    const user = userEvent.setup();
    render(<NewLotForm />);
    await selectRevision(user);
    await user.clear(screen.getByLabelText('Porções'));
    await user.type(screen.getByLabelText('Porções'), '30');
    await user.click(screen.getByRole('button', { name: 'Criar lote' }));
    expect(mockCreate).toHaveBeenCalledWith({
      code: expect.stringMatching(/^LOTE-\d{8}-\d{4}$/),
      sheetRevisionId: 'rev-1',
      plannedPortions: 30,
    });
    expect(mockPush).toHaveBeenCalledWith('/producao/o1');
  });

  it('mostra a mensagem do backend quando a criação falha', async () => {
    mockCreate.mockRejectedValue({
      response: { data: { message: 'Revisão não aprovada' } },
    });
    const user = userEvent.setup();
    render(<NewLotForm />);
    await selectRevision(user);
    await user.type(screen.getByLabelText('Porções'), '30');
    await user.click(screen.getByRole('button', { name: 'Criar lote' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Revisão não aprovada',
    );
  });
});
