import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SheetOutputsEditor from './sheet-outputs-editor';
import { useItemLookups } from '@/hooks/use-items';
import type { DraftOutput, DraftState } from '@/lib/sheet-payload';
import { emptyDraft } from '@/lib/sheet-payload';

jest.mock('@/hooks/use-items', () => ({
  useItemLookups: jest.fn(),
}));

const lookups = [
  {
    id: 'prod-1',
    name: 'Bolo de cenoura',
    unit: 'KG',
    costPrice: 20,
    salePrice: 30,
    stock: 0,
    canPurchase: false,
    canProduce: true,
    canIngredient: false,
    canSell: true,
    categoryName: 'Bolos',
  },
  {
    id: 'prod-2',
    name: 'Cobertura de chocolate',
    unit: 'UN',
    costPrice: 5,
    salePrice: 10,
    stock: 0,
    canPurchase: false,
    canProduce: true,
    canIngredient: false,
    canSell: true,
    categoryName: 'Bolos',
  },
  {
    id: 'ing-1',
    name: 'Cenoura',
    unit: 'KG',
    costPrice: 4,
    salePrice: 0,
    stock: 10,
    canPurchase: true,
    canProduce: false,
    canIngredient: true,
    canSell: false,
    categoryName: 'Hortifruti',
  },
  {
    id: 'inactive-1',
    name: 'SKU inativo',
    unit: 'KG',
    costPrice: 2,
    salePrice: 0,
    stock: 0,
    canPurchase: false,
    canProduce: true,
    canIngredient: false,
    canSell: false,
    categoryName: 'Bolos',
    isActive: false,
  },
];

const output = (overrides: Partial<DraftOutput> = {}): DraftOutput => ({
  rowKey: `key-${overrides.itemId ?? 'x'}`,
  itemId: 'prod-1',
  plannedQuantity: '2',
  unit: 'KG',
  isPrimary: false,
  isByproduct: false,
  specificUnitCost: '0',
  allocationValue: '',
  notes: '',
  ...overrides,
});

const draftWith = (overrides: Partial<DraftState> = {}): DraftState => ({
  ...emptyDraft(),
  ...overrides,
});

function renderEditor(
  initial: DraftState,
  fieldErrors?: Record<string, string>,
) {
  let latest = initial;
  function Harness() {
    const [draft, setDraft] = useState(initial);
    return (
      <SheetOutputsEditor
        draft={draft}
        fieldErrors={fieldErrors}
        onChange={(next) => {
          latest = next;
          setDraft(next);
        }}
      />
    );
  }
  const utils = render(<Harness />);
  return { ...utils, getLatest: () => latest };
}

beforeEach(() => {
  jest.clearAllMocks();
  (useItemLookups as jest.Mock).mockReturnValue({ data: lookups });
});

describe('SheetOutputsEditor', () => {
  it('exibe o aviso de simulação quando não há saídas e permite adicionar saída', () => {
    renderEditor(draftWith());

    expect(
      screen.getByText(
        'Sem SKU de saída: ficha não pode abrir lote; apenas simulação',
      ),
    ).toBeInTheDocument();
    expect(useItemLookups).toHaveBeenCalledWith('produce');
    expect(
      screen.getByRole('button', { name: 'Adicionar saída' }),
    ).toBeEnabled();
  });

  it('desabilita adicionar saída quando não há SKUs produzíveis', () => {
    (useItemLookups as jest.Mock).mockReturnValue({
      data: lookups.filter((item) => !item.canProduce),
    });
    renderEditor(draftWith());

    expect(
      screen.getByRole('button', { name: 'Adicionar saída' }),
    ).toBeDisabled();
    expect(
      screen.getByText('Nenhum SKU disponível para produzir.'),
    ).toBeInTheDocument();
  });

  it('adiciona saída, seleciona SKU produzido e define a unidade padrão do item', async () => {
    const user = userEvent.setup();
    const { getLatest } = renderEditor(draftWith());

    await user.click(screen.getByRole('button', { name: 'Adicionar saída' }));
    expect(getLatest().outputs).toHaveLength(1);
    expect(getLatest().outputs[0].isPrimary).toBe(true);

    await user.click(screen.getByRole('combobox', { name: 'SKU de saída 1' }));
    expect(
      screen.queryByRole('option', { name: /Cenoura/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: /SKU inativo/ }),
    ).not.toBeInTheDocument();
    await user.click(
      await screen.findByRole('option', { name: /Bolo de cenoura/ }),
    );

    expect(getLatest().outputs[0].itemId).toBe('prod-1');
    expect(getLatest().outputs[0].unit).toBe('KG');
    expect(
      screen.queryByText(
        'Sem SKU de saída: ficha não pode abrir lote; apenas simulação',
      ),
    ).not.toBeInTheDocument();
  });

  it('remove saída e promove a primeira restante a principal', async () => {
    const user = userEvent.setup();
    const { getLatest } = renderEditor(
      draftWith({
        outputs: [
          output({ itemId: 'prod-1', isPrimary: true }),
          output({ itemId: 'prod-2', unit: 'UN', isPrimary: false }),
        ],
      }),
    );

    await user.click(
      screen.getByRole('button', { name: 'Remover saída 1' }),
    );

    expect(getLatest().outputs).toHaveLength(1);
    expect(getLatest().outputs[0].itemId).toBe('prod-2');
    expect(getLatest().outputs[0].isPrimary).toBe(true);
  });

  it('marca apenas uma saída como principal', async () => {
    const user = userEvent.setup();
    const { getLatest } = renderEditor(
      draftWith({
        outputs: [
          output({ itemId: 'prod-1', isPrimary: true }),
          output({ itemId: 'prod-2', unit: 'UN', isPrimary: false }),
        ],
      }),
    );

    await user.click(screen.getByLabelText('Principal 2'));

    expect(getLatest().outputs[0].isPrimary).toBe(false);
    expect(getLatest().outputs[1].isPrimary).toBe(true);
  });

  it('reordena saídas com as setas', async () => {
    const user = userEvent.setup();
    const { getLatest } = renderEditor(
      draftWith({
        outputs: [
          output({ itemId: 'prod-1', isPrimary: true }),
          output({ itemId: 'prod-2', unit: 'UN', isPrimary: false }),
        ],
      }),
    );

    await user.click(
      screen.getByRole('button', { name: 'Mover saída 1 para baixo' }),
    );

    expect(getLatest().outputs.map((item) => item.itemId)).toEqual([
      'prod-2',
      'prod-1',
    ]);
    expect(
      screen.getByRole('button', { name: 'Mover saída 1 para cima' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Mover saída 2 para baixo' }),
    ).toBeDisabled();
  });

  it('limpa os valores de rateio ao trocar de método', async () => {
    const user = userEvent.setup();
    const { getLatest } = renderEditor(
      draftWith({
        allocationMethod: 'WEIGHT_OR_QUANTITY',
        outputs: [
          output({ itemId: 'prod-1', allocationValue: '5' }),
          output({ itemId: 'prod-2', unit: 'UN', allocationValue: '3' }),
        ],
      }),
    );

    await user.click(screen.getByRole('combobox', { name: 'Método de rateio' }));
    await user.click(await screen.findByRole('option', { name: 'Valor econômico' }));

    expect(getLatest().allocationMethod).toBe('ECONOMIC_VALUE');
    expect(getLatest().outputs.map((item) => item.allocationValue)).toEqual([
      '',
      '',
    ]);
  });

  it('oferece os métodos de rateio com os rótulos exatos e permite trocar', async () => {
    const user = userEvent.setup();
    const { getLatest } = renderEditor(draftWith());

    await user.click(screen.getByRole('combobox', { name: 'Método de rateio' }));
    expect(
      await screen.findByRole('option', { name: 'Peso ou quantidade' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Valor econômico' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Percentual predefinido' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', {
        name: 'Valorização específica de subproduto',
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('option', { name: 'Percentual predefinido' }),
    );
    expect(getLatest().allocationMethod).toBe('PREDEFINED_PERCENTAGE');
  });

  it('adapta o rótulo do valor de rateio ao método escolhido', () => {
    const { unmount } = renderEditor(
      draftWith({
        allocationMethod: 'WEIGHT_OR_QUANTITY',
        outputs: [output({ allocationValue: '' })],
      }),
    );
    expect(screen.getByLabelText('Peso equivalente 1')).toBeInTheDocument();
    unmount();

    const economic = renderEditor(
      draftWith({
        allocationMethod: 'ECONOMIC_VALUE',
        outputs: [output({ allocationValue: '12' })],
      }),
    );
    expect(
      screen.getByLabelText('Valor econômico unitário (R$) 1'),
    ).toBeInTheDocument();
    economic.unmount();

    const percentage = renderEditor(
      draftWith({
        allocationMethod: 'PREDEFINED_PERCENTAGE',
        outputs: [output({ allocationValue: '100' })],
      }),
    );
    expect(
      screen.getByLabelText('Percentual de rateio (%) 1'),
    ).toBeInTheDocument();
    percentage.unmount();

    renderEditor(
      draftWith({
        allocationMethod: 'BYPRODUCT_SPECIFIC_VALUE',
        outputs: [output({ allocationValue: '5', isByproduct: true })],
      }),
    );
    expect(
      screen.getByLabelText('Valor específico do subproduto (R$/un) 1'),
    ).toBeInTheDocument();
  });

  it('valida que a soma dos percentuais não-subproduto é 100 no formulário', () => {
    const { rerender } = render(
      <SheetOutputsEditor
        draft={draftWith({
          allocationMethod: 'PREDEFINED_PERCENTAGE',
          outputs: [
            output({ itemId: 'prod-1', allocationValue: '40', isPrimary: true }),
            output({ itemId: 'prod-2', unit: 'UN', allocationValue: '40' }),
          ],
        })}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Soma dos percentuais das saídas deve ser 100%',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('80%');

    rerender(
      <SheetOutputsEditor
        draft={draftWith({
          allocationMethod: 'PREDEFINED_PERCENTAGE',
          outputs: [
            output({ itemId: 'prod-1', allocationValue: '100', isPrimary: true }),
            output({
              itemId: 'prod-2',
              unit: 'UN',
              allocationValue: '40',
              isByproduct: true,
            }),
          ],
        })}
        onChange={jest.fn()}
      />,
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('aceita tolerância de 0,01 na soma dos percentuais e ignora subprodutos', () => {
    const { rerender } = render(
      <SheetOutputsEditor
        draft={draftWith({
          allocationMethod: 'PREDEFINED_PERCENTAGE',
          outputs: [
            output({ itemId: 'prod-1', allocationValue: '60', isPrimary: true }),
            output({
              itemId: 'prod-2',
              unit: 'UN',
              allocationValue: '40,005',
            }),
          ],
        })}
        onChange={jest.fn()}
      />,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(
      <SheetOutputsEditor
        draft={draftWith({
          allocationMethod: 'PREDEFINED_PERCENTAGE',
          outputs: [
            output({ itemId: 'prod-1', allocationValue: '60', isPrimary: true }),
            output({
              itemId: 'prod-2',
              unit: 'UN',
              allocationValue: '40,02',
            }),
          ],
        })}
        onChange={jest.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Soma dos percentuais das saídas deve ser 100%',
    );
  });

  it('exibe erros de campo do backend por saída e no método de rateio', () => {
    renderEditor(
      draftWith({
        allocationMethod: 'WEIGHT_OR_QUANTITY',
        outputs: [output({ plannedQuantity: '' })],
      }),
      {
        allocationMethod: 'Método de rateio inválido',
        'outputs.0.plannedQuantity':
          'Quantidade prevista deve ser maior que zero',
        'outputs.0.isPrimary':
          'Apenas uma saída pode ser marcada como principal',
        'outputs.0.isByproduct':
          'Subproduto inválido para esta saída',
      },
    );

    expect(screen.getByText('Método de rateio inválido')).toBeInTheDocument();
    expect(
      screen.getByText('Quantidade prevista deve ser maior que zero'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Apenas uma saída pode ser marcada como principal'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Subproduto inválido para esta saída'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Quantidade prevista 1')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('mapeia outputs.N do backend para a linha visível correta ignorando linhas sem SKU', () => {
    renderEditor(
      draftWith({
        allocationMethod: 'WEIGHT_OR_QUANTITY',
        outputs: [
          output({
            rowKey: 'blank',
            itemId: null,
            plannedQuantity: '',
          }),
          output({
            rowKey: 'valid',
            itemId: 'prod-1',
            plannedQuantity: '',
          }),
        ],
      }),
      {
        'outputs.0.plannedQuantity':
          'Quantidade prevista deve ser maior que zero',
      },
    );

    expect(screen.getByLabelText('Quantidade prevista 1')).not.toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByLabelText('Quantidade prevista 2')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(
      screen.getAllByText('Quantidade prevista deve ser maior que zero'),
    ).toHaveLength(1);
  });

  it('ignora linhas sem SKU na soma e na validação de percentuais', () => {
    renderEditor(
      draftWith({
        allocationMethod: 'PREDEFINED_PERCENTAGE',
        outputs: [
          output({
            rowKey: 'blank',
            itemId: null,
            allocationValue: '50',
          }),
          output({
            rowKey: 'valid',
            itemId: 'prod-1',
            allocationValue: '100',
          }),
        ],
      }),
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText(/Soma dos percentuais/)).toHaveTextContent('100');
  });

  it('atualiza quantidade, custo específico, valor de rateio e observações', () => {
    const onChange = jest.fn();
    render(
      <SheetOutputsEditor
        draft={draftWith({
          allocationMethod: 'ECONOMIC_VALUE',
          outputs: [output({ itemId: 'prod-1', allocationValue: '12' })],
        })}
        onChange={onChange}
      />,
    );

    fireEvent.change(screen.getByLabelText('Quantidade prevista 1'), {
      target: { value: '1,5' },
    });
    expect(onChange.mock.calls[0][0].outputs[0].plannedQuantity).toBe('1,5');

    fireEvent.change(screen.getByLabelText('Custo específico unitário 1'), {
      target: { value: '2,50' },
    });
    expect(onChange.mock.calls[1][0].outputs[0].specificUnitCost).toBe('2,50');

    fireEvent.change(
      screen.getByLabelText('Valor econômico unitário (R$) 1'),
      { target: { value: '15' } },
    );
    expect(onChange.mock.calls[2][0].outputs[0].allocationValue).toBe('15');

    fireEvent.change(screen.getByLabelText('Observações 1'), {
      target: { value: 'Sabor chocolate' },
    });
    expect(onChange.mock.calls[3][0].outputs[0].notes).toBe(
      'Sabor chocolate',
    );

    fireEvent.click(screen.getByLabelText('Subproduto 1'));
    expect(onChange.mock.calls[4][0].outputs[0].isByproduct).toBe(true);
  });
});
