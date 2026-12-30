import { fireEvent, render, screen } from '@testing-library/react';
import Cart from './cart';
import type { CartItem } from './cart';

const kgItem = (overrides: Partial<CartItem> = {}): CartItem => ({
  itemId: 'item-kg',
  name: 'Arroz',
  unit: 'KG',
  quantity: 1,
  unitPrice: 20,
  notes: '',
  availableStock: 2.5,
  ...overrides,
});

const renderCart = (
  items: CartItem[],
  overrides: Partial<React.ComponentProps<typeof Cart>> = {},
) => {
  const props: React.ComponentProps<typeof Cart> = {
    items,
    discount: 0,
    error: null,
    onQuantityChange: jest.fn(),
    onNotesChange: jest.fn(),
    onRemove: jest.fn(),
    onDiscountChange: jest.fn(),
    onConfirm: jest.fn(),
    isSubmitting: false,
    ...overrides,
  };
  render(<Cart {...props} />);
  return props;
};

describe('Cart', () => {
  it('accepts decimal KG quantity with comma and sends number 1.25', () => {
    const props = renderCart([kgItem()]);
    const input = screen.getByLabelText('Quantidade de Arroz');
    fireEvent.change(input, { target: { value: '1,25' } });

    expect(props.onQuantityChange).toHaveBeenCalledWith('item-kg', 1.25);
    expect(screen.getByLabelText('Quantidade de Arroz')).toHaveValue('1,25');
  });

  it('accepts decimal KG quantity with dot and sends number 0.5', () => {
    const props = renderCart([kgItem({ availableStock: 5 })]);
    fireEvent.change(screen.getByLabelText('Quantidade de Arroz'), {
      target: { value: '0.5' },
    });
    expect(props.onQuantityChange).toHaveBeenCalledWith('item-kg', 0.5);
  });

  it('blocks quantity above available balance with the exact warning', () => {
    const props = renderCart([kgItem()]);
    fireEvent.change(screen.getByLabelText('Quantidade de Arroz'), {
      target: { value: '3' },
    });

    expect(props.onQuantityChange).not.toHaveBeenCalled();
    expect(
      screen.getByText('Sem saldo: produza ou registre entrada'),
    ).toBeInTheDocument();
  });

  it('rejects decimal quantity for UN items', () => {
    const props = renderCart([
      kgItem({ itemId: 'item-un', name: 'Salgado', unit: 'UN', quantity: 1, availableStock: 5 }),
    ]);
    fireEvent.change(screen.getByLabelText('Quantidade de Salgado'), {
      target: { value: '1,5' },
    });

    expect(props.onQuantityChange).not.toHaveBeenCalled();
    expect(
      screen.getByText('Quantidade deve ser inteira para itens vendidos por unidade'),
    ).toBeInTheDocument();
  });

  it('rejects more than 3 decimal places', () => {
    const props = renderCart([kgItem({ availableStock: 5 })]);
    fireEvent.change(screen.getByLabelText('Quantidade de Arroz'), {
      target: { value: '1,2345' },
    });

    expect(props.onQuantityChange).not.toHaveBeenCalled();
    expect(
      screen.getByText('Quantidade deve ter no máximo 3 casas decimais'),
    ).toBeInTheDocument();
  });

  it('increments UN by 1 and fractional KG by 0.1 on +/- buttons', () => {
    const unProps = renderCart([
      kgItem({ itemId: 'item-un', name: 'Salgado', unit: 'UN', quantity: 1, availableStock: 5 }),
    ]);
    fireEvent.click(screen.getByLabelText('Aumentar Salgado'));
    expect(unProps.onQuantityChange).toHaveBeenCalledWith('item-un', 2);
  });

  it('increments fractional KG by 0.1 and blocks above available stock', () => {
    const props = renderCart([kgItem({ quantity: 2.5, availableStock: 2.5 })]);
    fireEvent.click(screen.getByLabelText('Aumentar Arroz'));

    expect(props.onQuantityChange).not.toHaveBeenCalled();
    expect(
      screen.getByText('Sem saldo: produza ou registre entrada'),
    ).toBeInTheDocument();
  });

  it('shows the submit error as an alert and keeps items rendered', () => {
    renderCart([kgItem()], {
      error:
        'Estoque insuficiente para vender Arroz: disponível 0 kg, solicitado 1 kg.',
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Estoque insuficiente para vender Arroz: disponível 0 kg, solicitado 1 kg.',
    );
    expect(screen.getByText('Arroz')).toBeInTheDocument();
  });
});
