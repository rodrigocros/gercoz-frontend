import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FormulationTab from './formulation-tab';
import type { DraftItem } from '@/lib/sheet-payload';
import { emptyDraft } from '@/lib/sheet-payload';
import { useIngredients } from '@/hooks/use-ingredients';
import { useCatalogFactors } from '@/hooks/use-yields';
import { useItemLookups } from '@/hooks/use-items';
import type { YieldCatalogFactor } from '@/types/yields';

jest.mock('@/hooks/use-ingredients');
jest.mock('@/hooks/use-items', () => ({
  useItemLookups: jest.fn(() => ({
    data: [
      {
        id: 'ing-1',
        name: 'Frango inteiro',
        unit: 'KG',
        costPrice: 20,
        canPurchase: true,
        canIngredient: true,
        canProduce: false,
      },
      {
        id: 'inter-1',
        name: 'Molho base',
        unit: 'KG',
        costPrice: 12,
        canPurchase: false,
        canIngredient: true,
        canProduce: true,
      },
      {
        id: 'compra-1',
        name: 'Item só comprado',
        unit: 'KG',
        costPrice: 5,
        canPurchase: true,
        canIngredient: false,
        canProduce: false,
      },
    ],
  })),
}));
jest.mock('@/hooks/use-yields', () => ({ useCatalogFactors: jest.fn() }));
jest.mock('@/hooks/use-technical-sheets', () => ({
  useTechnicalSheets: () => ({ data: [] }),
  useTechnicalSheetRevisions: () => ({ data: [] }),
}));

const ingredientItem = (
  rowKey: string,
  quantity: string,
  overrides: Partial<DraftItem> = {},
): DraftItem => ({
  rowKey,
  kind: 'INGREDIENT',
  ingredientId: 'ing-1',
  subrecipeRevisionId: null,
  subrecipeSheetId: null,
  base: 'PC',
  yieldRole: 'CONTRIBUTING',
  quantity,
  unit: 'KG',
  fc: '',
  fco: '',
  fcoFactorId: null,
  notes: '',
  ...overrides,
});

const catalogFactor = (
  id: string,
  fator: number,
  overrides: Partial<YieldCatalogFactor> = {},
): YieldCatalogFactor => ({
  id,
  category: { id: 'cat-1', name: 'Aves' },
  food: { id: 'food-1', name: 'Coxa de frango' },
  descricaoOriginal: 'Coxa de frango assada',
  method: { id: 'met-1', name: 'Assada' },
  metodoOriginal: 'Assada',
  presentation: { id: 'pres-1', name: 'Conforme estudo' },
  factorType: { id: 'type-1', name: 'FCy publicado (PC/PL)' },
  fator,
  rendimentoPercentual: fator * 100,
  fatorComResiduos: null,
  sampleSize: null,
  incerteza: null,
  minFactor: null,
  maxFactor: null,
  tempCentroEstudoC: null,
  denominator: { id: 'den-1', name: 'Peso cru limpo' },
  numerator: { id: 'num-1', name: 'Peso após cocção' },
  source: { id: 'src-1', name: 'Pereira (2017), UFCG', url: null },
  localizador: null,
  status: { id: 'st-1', name: 'Referência bibliográfica; validar' },
  observacao: null,
  isManual: false,
  createdAt: '2026-12-15T00:00:00.000Z',
  ...overrides,
});

const approvedFc = catalogFactor('UFCG-128', 1.1);
const approvedFco = catalogFactor('UFCG-129', 0.8, {
  food: { id: 'food-2', name: 'Peito de frango' },
  descricaoOriginal: 'Peito de frango assado',
});

beforeEach(() => {
  jest.clearAllMocks();
  (useIngredients as jest.Mock).mockReturnValue({
    data: [{ id: 'ing-1', name: 'Frango inteiro', unit: 'KG', isActive: true }],
  });
});

beforeEach(() => {
  (useCatalogFactors as jest.Mock).mockReturnValue({
    data: { items: [], total: 0, page: 1, pageSize: 20, totalPages: 1 },
    isLoading: false,
    isFetching: false,
  });
});

describe('FormulationTab', () => {
  it('atribui rowKey único ao adicionar itens', () => {
    const onChange = jest.fn();
    const { rerender } = render(
      <FormulationTab draft={emptyDraft()} onChange={onChange} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar item' }));
    const afterFirst = onChange.mock.calls[0][0];
    rerender(<FormulationTab draft={afterFirst} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar item' }));
    const afterSecond = onChange.mock.calls[1][0];

    expect(afterSecond.items).toHaveLength(2);
    expect(afterSecond.items[0].rowKey).toBeTruthy();
    expect(afterSecond.items[0].rowKey).not.toBe(afterSecond.items[1].rowKey);
  });

  it('atribui rowKey único ao adicionar alergênicos', () => {
    const onChange = jest.fn();
    const { rerender } = render(
      <FormulationTab draft={emptyDraft()} onChange={onChange} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar alergênico' }));
    const afterFirst = onChange.mock.calls[0][0];
    rerender(<FormulationTab draft={afterFirst} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar alergênico' }));
    const afterSecond = onChange.mock.calls[1][0];

    expect(afterSecond.allergens).toHaveLength(2);
    expect(afterSecond.allergens[0].rowKey).toBeTruthy();
    expect(afterSecond.allergens[0].rowKey).not.toBe(
      afterSecond.allergens[1].rowKey,
    );
  });

  it('mantém o segundo item intacto ao remover o primeiro', () => {
    const onChange = jest.fn();
    render(
      <FormulationTab
        draft={{
          ...emptyDraft(),
          items: [ingredientItem('row-a', '1'), ingredientItem('row-b', '2')],
        }}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Remover item 1' }));

    const next = onChange.mock.calls[0][0];
    expect(next.items).toHaveLength(1);
    expect(next.items[0].rowKey).toBe('row-b');
    expect(next.items[0].quantity).toBe('2');
  });

  it('não oferece seletor para FC e mantém o fator de correção manual', () => {
    const onChange = jest.fn();
    render(
      <FormulationTab
        draft={{ ...emptyDraft(), items: [ingredientItem('row-a', '1')] }}
        onChange={onChange}
        factors={[approvedFc, approvedFco]}
      />,
    );

    expect(
      screen.queryByRole('button', { name: 'Escolher fator FC 1' }),
    ).not.toBeInTheDocument();
    const field = screen.getByLabelText('FC 1') as HTMLInputElement;
    expect(field.readOnly).toBe(false);
    fireEvent.change(field, { target: { value: '1,2' } });
    expect(onChange.mock.calls[0][0].items[0].fc).toBe('1,2');
    expect(
      screen.getByRole('button', { name: 'Escolher fator FCo 1' }),
    ).toBeInTheDocument();
  });

  it('permite escolher um fator do catálogo para FCo pelo seletor pesquisável', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(
      <FormulationTab
        draft={{ ...emptyDraft(), items: [ingredientItem('row-a', '1')] }}
        onChange={onChange}
        factors={[approvedFc, approvedFco]}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Escolher fator FCo 1' }));
    expect(
      screen.getByRole('heading', { name: 'Escolher fator de FCo — item 1' }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText('Buscar fator'), 'peito');
    const option = screen.getByRole('button', { name: /Peito de frango/ });
    expect(option).toBeInTheDocument();
    expect(screen.queryByText(/Coxa de frango/)).not.toBeInTheDocument();

    await user.click(option);

    const nextItem = onChange.mock.calls[0][0].items[0];
    expect(nextItem.fcoFactorId).toBe('UFCG-129');
    expect(nextItem.fco).toBe('0,8');
  });

  it('mostra fator de FCo escolhido como somente leitura e permite voltar ao manual', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(
      <FormulationTab
        draft={{
          ...emptyDraft(),
          items: [
            ingredientItem('row-a', '1', {
              fco: '0,8',
              fcoFactorId: 'UFCG-129',
            }),
          ],
        }}
        onChange={onChange}
        factors={[approvedFco]}
      />,
    );

    const field = screen.getByLabelText('FCo 1') as HTMLInputElement;
    expect(field.readOnly).toBe(true);
    expect(field.value).toBe('0,8');
    expect(
      screen.getByText('Fator: Peito de frango — Assada (UFCG-129)'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Trocar fator FCo 1' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('FC 1')).not.toHaveAttribute('readonly');

    await user.click(
      screen.getByRole('button', { name: 'Informar manualmente FCo 1' }),
    );
    const nextItem = onChange.mock.calls[0][0].items[0];
    expect(nextItem.fcoFactorId).toBeNull();
    expect(nextItem.fco).toBe('0,8');
  });

  it('avisa quando o fator de FCo selecionado não está disponível e permite trocar', () => {
    render(
      <FormulationTab
        draft={{
          ...emptyDraft(),
          items: [
            ingredientItem('row-a', '1', {
              fco: '0,8',
              fcoFactorId: 'INEXISTENTE',
            }),
          ],
        }}
        onChange={jest.fn()}
        factors={[approvedFco]}
      />,
    );

    expect(
      screen.getByText('Fator selecionado não está mais disponível.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Trocar fator FCo 1' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Informar manualmente FCo 1' }),
    ).toBeInTheDocument();
  });

  it('avisa quando o fator de FCo não se aplica à base PL', () => {
    render(
      <FormulationTab
        draft={{
          ...emptyDraft(),
          items: [
            ingredientItem('row-a', '1', {
              base: 'PL',
              fco: '0,8',
              fcoFactorId: 'UFCG-129',
            }),
          ],
        }}
        onChange={jest.fn()}
        factors={[approvedFco]}
      />,
    );

    expect(
      screen.getByText('O fator de FCo não se aplica à base PL.'),
    ).toBeInTheDocument();
  });

  it('mostra um único rótulo de subreceita no item', () => {
    render(
      <FormulationTab
        draft={{
          ...emptyDraft(),
          items: [
            {
              ...ingredientItem('row-a', '1'),
              kind: 'SUBRECIPE',
              ingredientId: null,
              subrecipeRevisionId: 'rev-1',
            },
          ],
        }}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText('Subreceita 1')).toBeInTheDocument();
    const exactLabels = screen.getAllByText('Subreceita');
    expect(exactLabels).toHaveLength(1);
    expect(
      exactLabels[0].closest('[role="combobox"]'),
    ).toHaveAttribute('aria-label', 'Tipo 1');
  });

  it('em base PB mantém FC manual e não oferece seletor de FCo', () => {
    render(
      <FormulationTab
        draft={{
          ...emptyDraft(),
          items: [ingredientItem('row-a', '1', { base: 'PB' })],
        }}
        onChange={jest.fn()}
        factors={[approvedFc, approvedFco]}
      />,
    );

    expect(screen.getByText('FCo só se aplica na base PC')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Escolher fator FC 1' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Escolher fator FCo 1' }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('FC 1')).not.toHaveAttribute('readonly');
  });

  it('mostra o rótulo do tipo e não o valor interno ao escolher item', async () => {
    const user = userEvent.setup();
    let current = {
      ...emptyDraft(),
      items: [ingredientItem('row-a', '1')],
    };
    const onChange = jest.fn((next: typeof current) => {
      current = next;
    });
    const { rerender } = render(
      <FormulationTab draft={current} onChange={onChange} />,
    );
    expect(screen.getByRole('combobox', { name: 'Tipo 1' })).toHaveTextContent(
      'Insumo',
    );

    await user.click(screen.getByRole('combobox', { name: 'Tipo 1' }));
    await user.click(
      await screen.findByRole('option', { name: 'Subreceita' }),
    );
    rerender(<FormulationTab draft={current} onChange={onChange} />);

    const trigger = screen.getByRole('combobox', { name: 'Tipo 1' });
    expect(trigger).toHaveTextContent('Subreceita');
    expect(trigger).not.toHaveTextContent('SUBRECIPE');
    expect(screen.getByRole('combobox', { name: 'Base 1' })).toHaveTextContent(
      'PC — peso cozido',
    );
  });

  it('mantém o campo manual editável quando nenhum fator foi escolhido', () => {
    const onChange = jest.fn();
    render(
      <FormulationTab
        draft={{ ...emptyDraft(), items: [ingredientItem('row-a', '1')] }}
        onChange={onChange}
        factors={[approvedFc]}
      />,
    );

    const field = screen.getByLabelText('FC 1') as HTMLInputElement;
    expect(field.readOnly).toBe(false);
    fireEvent.change(field, { target: { value: '1,2' } });
    expect(onChange.mock.calls[0][0].items[0].fc).toBe('1,2');
  });

  it('lista intermediários (canIngredient) com unidade e custo médio no seletor de insumo', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(
      <FormulationTab
        draft={{ ...emptyDraft(), items: [ingredientItem('row-a', '1')] }}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByRole('combobox', { name: 'Insumo 1' }));
    expect(useItemLookups).toHaveBeenCalledWith('ingredient');

    const intermediate = await screen.findByRole('option', {
      name: /Molho base/,
    });
    expect(intermediate).toHaveTextContent('KG');
    expect(intermediate).toHaveTextContent('R$ 12,00');
    expect(
      screen.queryByRole('option', { name: /Item só comprado/ }),
    ).not.toBeInTheDocument();

    await user.click(intermediate);
    expect(onChange.mock.calls[0][0].items[0].ingredientId).toBe('inter-1');
  });
});
