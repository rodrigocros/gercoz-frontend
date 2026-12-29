import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import IngredientSelect from './ingredient-select';
import { useItemLookups } from '@/hooks/use-items';

jest.mock('@/hooks/use-items', () => ({
  useItemLookups: jest.fn(),
}));

const lookups = [
  {
    id: 'ing-1',
    name: 'Frango inteiro',
    unit: 'KG',
    costPrice: 20,
    salePrice: 0,
    stock: 10,
    canPurchase: true,
    canProduce: false,
    canIngredient: true,
    canSell: false,
    categoryName: 'Carnes',
  },
  {
    id: 'ing-2',
    name: 'Peito de frango',
    unit: 'KG',
    costPrice: 25,
    salePrice: 0,
    stock: 8,
    canPurchase: false,
    canProduce: false,
    canIngredient: true,
    canSell: false,
    categoryName: 'Carnes',
  },
  {
    id: 'inter-1',
    name: 'Molho base',
    unit: 'KG',
    costPrice: 12,
    salePrice: 0,
    stock: 0,
    canPurchase: false,
    canProduce: true,
    canIngredient: true,
    canSell: false,
    categoryName: 'Molhos',
  },
  {
    id: 'ing-3',
    name: 'Item só comprado',
    unit: 'KG',
    costPrice: 4,
    salePrice: 0,
    stock: 10,
    canPurchase: true,
    canProduce: false,
    canIngredient: false,
    canSell: false,
    categoryName: 'Secos',
  },
  {
    id: 'sell-1',
    name: 'Produto vendido',
    unit: 'UN',
    costPrice: 5,
    salePrice: 10,
    stock: 3,
    canPurchase: false,
    canProduce: false,
    canIngredient: false,
    canSell: true,
    categoryName: 'Vendas',
  },
  {
    id: 'ing-4',
    name: 'Item inativo',
    unit: 'KG',
    costPrice: 4,
    salePrice: 0,
    stock: 1,
    canPurchase: true,
    canProduce: false,
    canIngredient: true,
    canSell: false,
    categoryName: 'Secos',
    isActive: false,
  },
];

const onChange = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  (useItemLookups as jest.Mock).mockReturnValue({ data: lookups });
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

  it('lista apenas itens ativos com canIngredient ou canPurchase', async () => {
    const user = userEvent.setup();
    render(
      <IngredientSelect value={null} onChange={onChange} ariaLabel="Insumo" />,
    );

    expect(useItemLookups).toHaveBeenCalled();

    await user.click(screen.getByRole('combobox', { name: 'Insumo' }));
    expect(
      await screen.findByRole('option', { name: 'Frango inteiro' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Peito de frango' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: /Molho base/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Item só comprado' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: 'Produto vendido' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: 'Item inativo' }),
    ).not.toBeInTheDocument();
  });

  it('no modo ingredientOnly restringe a canIngredient e mostra unidade e custo médio', async () => {
    const user = userEvent.setup();
    render(
      <IngredientSelect
        value={null}
        onChange={onChange}
        ariaLabel="Insumo da ficha"
        ingredientOnly
      />,
    );

    expect(useItemLookups).toHaveBeenCalledWith('ingredient');
    await user.click(screen.getByRole('combobox', { name: 'Insumo da ficha' }));

    const intermediate = await screen.findByRole('option', {
      name: /Molho base/,
    });
    expect(intermediate).toHaveTextContent('KG');
    expect(intermediate).toHaveTextContent('R$ 12,00');
    expect(
      screen.getByRole('option', { name: /Frango inteiro/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: /Item só comprado/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: /Produto vendido/ }),
    ).not.toBeInTheDocument();
  });
});
