import { render, screen, fireEvent } from '@testing-library/react';
import FormulationTab from './formulation-tab';
import type { DraftItem } from '@/lib/sheet-payload';
import { emptyDraft } from '@/lib/sheet-payload';
import { useIngredients } from '@/hooks/use-ingredients';

jest.mock('@/hooks/use-ingredients');

const ingredientItem = (rowKey: string, quantity: string): DraftItem => ({
  rowKey,
  kind: 'INGREDIENT',
  ingredientId: 'ing-1',
  subrecipeRevisionId: null,
  subrecipeSheetId: null,
  base: 'PC',
  quantity,
  unit: 'KG',
  fc: '',
  fco: '',
  notes: '',
});

beforeEach(() => {
  jest.clearAllMocks();
  (useIngredients as jest.Mock).mockReturnValue({
    data: [{ id: 'ing-1', name: 'Frango inteiro', unit: 'KG', isActive: true }],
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
});
