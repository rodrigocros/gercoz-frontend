import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MovimentacoesDeEstoquePage from './page';
import { useStockMovements } from '@/hooks/use-stock-movements';
import { dateInputToStartOfDayIso } from '@/lib/datetime';
import { useIngredients } from '@/hooks/use-ingredients';

jest.mock('@/hooks/use-stock-movements', () => {
  const actual = jest.requireActual('@/hooks/use-stock-movements');
  return { ...actual, useStockMovements: jest.fn() };
});
jest.mock('@/hooks/use-ingredients', () => ({ useIngredients: jest.fn() }));
jest.mock('@/hooks/use-items', () => ({
  useItemLookups: jest.fn(() => ({ data: [] })),
}));

const movements = [
  {
    id: 'm1',
    restaurantId: 'r1',
    ingredientId: 'ing-1',
    type: 'CONSUMPTION',
    quantity: 1,
    unit: 'KG',
    balanceBefore: 10,
    balanceAfter: 9,
    unitCost: 20,
    totalCost: 20,
    productionOrderId: 'o1',
    productionConsumptionId: 'c1',
    sheetRevisionId: 'rev-1',
    purchaseId: null,
    purchaseInvoiceId: null,
    notes: 'Registro manual',
    createdBy: 'u1',
    createdAt: '2026-12-22T12:00:00.000Z',
    ingredient: { id: 'ing-1', name: 'Frango', unit: 'KG' },
    user: { id: 'u1', name: 'Ana' },
    productionOrder: { id: 'o1', code: 'LOTE-1' },
    purchaseInvoice: null,
    purchase: null,
  },
  {
    id: 'm2',
    restaurantId: 'r1',
    ingredientId: 'ing-1',
    type: 'PURCHASE',
    quantity: 5,
    unit: 'KG',
    balanceBefore: 9,
    balanceAfter: 14,
    unitCost: 10,
    totalCost: 50,
    productionOrderId: null,
    productionConsumptionId: null,
    sheetRevisionId: null,
    purchaseId: 'p1',
    purchaseInvoiceId: 'n1',
    notes: null,
    createdBy: 'u1',
    createdAt: '2026-12-22T13:00:00.000Z',
    ingredient: { id: 'ing-1', name: 'Frango', unit: 'KG' },
    user: { id: 'u1', name: 'Ana' },
    productionOrder: null,
    purchaseInvoice: null,
    purchase: {
      id: 'p1',
      invoiceNumber: 'NF-123',
      supplier: { id: 's1', name: 'Fornecedor A' },
    },
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  (useIngredients as jest.Mock).mockReturnValue({ data: [] });
  (useStockMovements as jest.Mock).mockReturnValue({
    data: movements,
    isLoading: false,
    error: null,
  });
});

describe('MovimentacoesDeEstoquePage', () => {
  it('lista movimentações com saldo antes/depois, origem e usuário', () => {
    render(<MovimentacoesDeEstoquePage />);

    expect(screen.getByRole('heading', { name: 'Movimentações de estoque' })).toBeInTheDocument();
    expect(screen.getAllByText('Frango')).toHaveLength(2);
    expect(screen.getByText('Consumo')).toBeInTheDocument();
    expect(screen.getByText('Compra')).toBeInTheDocument();
    expect(screen.getByText('10 kg')).toBeInTheDocument();
    expect(screen.getAllByText('9 kg')).toHaveLength(2);
    expect(screen.getByText('14 kg')).toBeInTheDocument();
    expect(screen.getByText('Lote LOTE-1')).toBeInTheDocument();
    expect(screen.getByText('Nota NF-123')).toBeInTheDocument();
    expect(screen.getAllByText('Ana')).toHaveLength(2);
    expect(screen.getByText('Registro manual')).toBeInTheDocument();
  });

  it('repassa filtros de tipo e data para a consulta', async () => {
    const user = userEvent.setup();
    render(<MovimentacoesDeEstoquePage />);

    await user.click(screen.getByRole('combobox', { name: 'Tipo' }));
    await user.click(await screen.findByRole('option', { name: 'Compra' }));
    expect(useStockMovements).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'PURCHASE' }),
    );

    fireEvent.change(screen.getByLabelText('De'), {
      target: { value: '2026-12-01' },
    });
    expect(useStockMovements).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: 'PURCHASE',
        from: dateInputToStartOfDayIso('2026-12-01'),
      }),
    );
  });

  it('mostra estado vazio quando não há movimentações', () => {
    (useStockMovements as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });
    render(<MovimentacoesDeEstoquePage />);
    expect(
      screen.getByText('Nenhuma movimentação encontrada para os filtros.'),
    ).toBeInTheDocument();
  });
});
