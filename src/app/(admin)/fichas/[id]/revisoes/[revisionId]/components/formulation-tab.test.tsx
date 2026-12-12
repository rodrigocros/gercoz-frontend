import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FormulationTab from './formulation-tab';
import type { DraftItem } from '@/lib/sheet-payload';
import { emptyDraft } from '@/lib/sheet-payload';
import { useIngredients } from '@/hooks/use-ingredients';
import type { YieldFactor } from '@/types/yields';

jest.mock('@/hooks/use-ingredients');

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
  quantity,
  unit: 'KG',
  fc: '',
  fco: '',
  notes: '',
  ...overrides,
});

const approvedFc: YieldFactor = {
  id: 'f1', restaurantId: 'r1', ingredientId: 'ing-1', kind: 'FC',
  value: 1.1, cut: null, method: null, equipment: null, weighingPoint: null,
  source: null, sourceRef: null, notes: null, sampleSize: null,
  validFrom: null, validTo: null, status: 'APPROVED',
  createdBy: 'u1', approvedBy: 'u1', approvedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
};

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

  it('mostra campo FC herdado readOnly quando há fator elegível', () => {
    render(
      <FormulationTab
        draft={{ ...emptyDraft(), items: [ingredientItem('row-a', '1')] }}
        onChange={jest.fn()}
        factors={[approvedFc]}
      />,
    );

    expect((screen.getByLabelText('FC 1') as HTMLInputElement).readOnly).toBe(true);
    expect(screen.getByText('Herdado do fator homologado')).toBeInTheDocument();
  });

  it('avisa fator homologado e limpa o manual ao usar fator herdado', () => {
    const onChange = jest.fn();
    render(
      <FormulationTab
        draft={{ ...emptyDraft(), items: [ingredientItem('row-a', '1', { fc: '1,2' })] }}
        onChange={onChange}
        factors={[approvedFc]}
      />,
    );

    expect(screen.getByText('Há fator homologado para este insumo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Usar fator herdado' }));
    expect(onChange.mock.calls[0][0].items[0].fc).toBe('');
  });

  it('reseta fcoFromFactor ao trocar a base para PL, preservando o texto', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(
      <FormulationTab
        draft={{
          ...emptyDraft(),
          items: [ingredientItem('row-a', '1', {
            fc: '1,1', fco: '0,8', fcFromFactor: true, fcoFromFactor: true,
          })],
        }}
        onChange={onChange}
        factors={[approvedFc]}
      />,
    );

    await user.click(screen.getByRole('combobox', { name: 'Base 1' }));
    await user.click(
      await screen.findByRole('option', { name: 'PL — peso líquido' }),
    );

    const next = onChange.mock.calls[0][0].items[0];
    expect(next.fcoFromFactor).toBe(false);
    expect(next.fco).toBe('0,8');
    expect(next.fcFromFactor).toBe(true);
  });

  it('mostra link para fatores do insumo', () => {
    render(
      <FormulationTab
        draft={{ ...emptyDraft(), items: [ingredientItem('row-a', '1')] }}
        onChange={jest.fn()}
        factors={[approvedFc]}
      />,
    );

    const link = screen.getByRole('link', {
      name: 'Fatores do insumo (abre em nova aba)',
    });
    expect(link).toHaveAttribute('href', '/rendimento?ingrediente=ing-1');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('mostra que PB não herda fator', () => {
    render(
      <FormulationTab
        draft={{ ...emptyDraft(), items: [ingredientItem('row-a', '1', { base: 'PB' })] }}
        onChange={jest.fn()}
        factors={[approvedFc]}
      />,
    );

    expect(screen.getByText('PB não herda fator')).toBeInTheDocument();
  });
});
