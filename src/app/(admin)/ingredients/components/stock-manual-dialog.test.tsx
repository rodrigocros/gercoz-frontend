import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import StockManualDialog from './stock-manual-dialog';
import { useAdjustStock, useRegisterStockLoss } from '@/hooks/use-ingredients';
import type { Ingredient } from '@/hooks/use-ingredients';

jest.mock('@/hooks/use-ingredients', () => ({
  useAdjustStock: jest.fn(),
  useRegisterStockLoss: jest.fn(),
}));

const mockAdjust = jest.fn();
const mockLoss = jest.fn();

const ingredient: Ingredient = {
  id: 'ing-1',
  name: 'Frango',
  unit: 'KG',
  costPrice: 20,
  stock: 10,
  minStock: 2,
  isActive: true,
};

beforeEach(() => {
  jest.clearAllMocks();
  (useAdjustStock as jest.Mock).mockReturnValue({
    mutateAsync: mockAdjust,
    isPending: false,
  });
  (useRegisterStockLoss as jest.Mock).mockReturnValue({
    mutateAsync: mockLoss,
    isPending: false,
  });
});

describe('StockManualDialog', () => {
  it('exige motivo antes de registrar ajuste', async () => {
    const user = userEvent.setup();
    render(
      <StockManualDialog
        ingredient={ingredient}
        mode="adjustment"
        onClose={jest.fn()}
      />,
    );
    const quantity = screen.getByLabelText(/Saldo contado/) as HTMLInputElement;
    expect(quantity.value).toBe('10');
    await user.clear(quantity);
    await user.type(quantity, '8,5');
    await user.click(screen.getByRole('button', { name: 'Salvar ajuste' }));
    expect(
      await screen.findByText('Informe o motivo do ajuste'),
    ).toBeInTheDocument();
    expect(mockAdjust).not.toHaveBeenCalled();

    await user.type(
      screen.getByLabelText('Motivo'),
      'Contagem física do turno',
    );
    await user.click(screen.getByRole('button', { name: 'Salvar ajuste' }));
    await waitFor(() =>
      expect(mockAdjust).toHaveBeenCalledWith({
        quantity: 8.5,
        reason: 'Contagem física do turno',
      }),
    );
  });

  it('registra perda com quantidade positiva e motivo', async () => {
    const onClose = jest.fn();
    const user = userEvent.setup();
    render(
      <StockManualDialog
        ingredient={ingredient}
        mode="loss"
        onClose={onClose}
      />,
    );
    await user.type(screen.getByLabelText(/Quantidade da perda/), '2,5');
    await user.type(screen.getByLabelText('Motivo'), 'Validade vencida');
    await user.click(screen.getByRole('button', { name: 'Registrar perda' }));
    await waitFor(() =>
      expect(mockLoss).toHaveBeenCalledWith({
        quantity: 2.5,
        reason: 'Validade vencida',
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
