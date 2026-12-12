import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import IngredientSelect from './ingredient-select';
import { useIngredients } from '@/hooks/use-ingredients';

jest.mock('@/hooks/use-ingredients', () => ({
  useIngredients: jest.fn(),
}));

const ingredients = [
  { id: 'ing-1', name: 'Frango inteiro', unit: 'KG', isActive: true },
  { id: 'ing-2', name: 'Peito de frango', unit: 'KG', isActive: true },
];

const onChange = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  (useIngredients as jest.Mock).mockReturnValue({ data: ingredients });
});

describe('IngredientSelect', () => {
  it('mostra o nome do insumo quando há valor selecionado', () => {
    render(
      <IngredientSelect value="ing-1" onChange={onChange} ariaLabel="Insumo" />,
    );

    expect(screen.getByRole('combobox', { name: 'Insumo' })).toHaveTextContent(
      'Frango inteiro',
    );
  });

  it('mostra o placeholder quando não há valor', () => {
    render(
      <IngredientSelect value={null} onChange={onChange} ariaLabel="Insumo" />,
    );

    expect(screen.getByRole('combobox', { name: 'Insumo' })).toHaveTextContent(
      'Selecione o insumo',
    );
  });

  it('devolve o id do insumo escolhido', async () => {
    const user = userEvent.setup();
    render(
      <IngredientSelect value={null} onChange={onChange} ariaLabel="Insumo" />,
    );

    await user.click(screen.getByRole('combobox', { name: 'Insumo' }));
    await user.click(
      await screen.findByRole('option', { name: 'Peito de frango' }),
    );

    expect(onChange).toHaveBeenCalledWith('ing-2');
  });
});
