import userEvent from '@testing-library/user-event';
import { render, screen, within } from '@testing-library/react';
import ConsumptionSection from './consumption-section';
import {
  useAddConsumption, useUpdateConsumption, useRemoveConsumption,
} from '@/hooks/use-production';
import { useIngredients } from '@/hooks/use-ingredients';
import type { ProductionOrderDetail } from '@/types/production';

jest.mock('@/hooks/use-production', () => ({
  useAddConsumption: jest.fn(),
  useUpdateConsumption: jest.fn(),
  useRemoveConsumption: jest.fn(),
}));
jest.mock('@/hooks/use-ingredients', () => ({ useIngredients: jest.fn() }));
jest.mock('@/hooks/use-items', () => ({
  useItemLookups: jest.fn(() => ({
    data: [
      {
        id: 'ing-1',
        name: 'Peito de frango',
        unit: 'KG',
        canPurchase: true,
        canIngredient: true,
      },
    ],
  })),
}));

const mockAdd = jest.fn();
const mockUpdate = jest.fn();
const mockRemove = jest.fn();

const baseOrder: ProductionOrderDetail = {
  id: 'o1', restaurantId: 'r1', code: 'LOTE-1', status: 'IN_PROGRESS',
  sheetRevisionId: 'rev-1', plannedWeight: 3.6, plannedPortions: 24,
  actualWeight: null, actualPortions: null, rejectedPortions: null,
  leftoverWeight: null, leftoverDestination: null, packagingCost: null,
  otherCosts: null, equipment: null, program: null, gn: null, batches: null,
  shift: null, team: null, startAt: null, endAt: null, notes: null, version: 2,
  createdBy: 'u1', closedBy: null, closedAt: null,
  createdAt: '2026-12-09T08:00:00.000Z', updatedAt: '2026-12-09T08:00:00.000Z',
  sheet: { id: 'sh1', code: 'PROT-001', name: 'Peito de frango desfiado' },
  revision: {
    id: 'rev-1', revisionNumber: 1, status: 'APPROVED', yieldWeight: 3.6,
    yieldUnit: 'KG', standardPortion: 150, portionUnit: 'G',
    plannedPortions: 24, leftoverPolicy: 'ALL_TO_PORTIONS',
    approvedAt: '2026-12-01T00:00:00.000Z',
  },
  consumptions: [{
    id: 'c1', ingredientId: 'ing-1', ingredientName: 'Peito de frango',
    ingredientUnit: 'KG', sourceLot: 'L1', quantity: 1.5, unit: 'KG',
    quantityInIngredientUnit: 1.5, unitPrice: 20,
    priceValidFrom: '2026-12-01T00:00:00.000Z', priceMissing: false,
    fromPlan: false, lineCost: 30, notes: 'Resfriado',
  }],
  controls: [],
  summary: {
    plannedWeight: 3.6, plannedPortions: 24, actualWeight: null,
    actualPortions: null, rejectedPortions: null, conformingPortions: null,
    adherence: null, deviationPortions: null, leftoverWeight: null,
    usefulWeight: 3, costPerKgUseful: null, costAssignedToPortions: null,
    leftoverValue: 0, costTotal: 30, costComplete: true, missingPrices: [],
    costPerPortion: null,
  },
};

beforeEach(() => {
  jest.clearAllMocks();
  (useIngredients as jest.Mock).mockReturnValue({
    data: [{ id: 'ing-1', name: 'Peito de frango', unit: 'KG' }],
  });
  (useAddConsumption as jest.Mock).mockReturnValue({
    mutateAsync: mockAdd, isPending: false,
  });
  (useUpdateConsumption as jest.Mock).mockReturnValue({
    mutateAsync: mockUpdate, isPending: false,
  });
  (useRemoveConsumption as jest.Mock).mockReturnValue({
    mutateAsync: mockRemove, isPending: false,
  });
});

describe('ConsumptionSection', () => {
  it('lista consumo com preço snapshot, custo e preço ausente', () => {
    const order = {
      ...baseOrder,
      consumptions: [
        ...baseOrder.consumptions,
        {
          ...baseOrder.consumptions[0], id: 'c2', ingredientId: 'ing-2',
          ingredientName: 'Farinha', unitPrice: null, priceValidFrom: null,
          priceMissing: true, lineCost: null,
        },
      ],
    };
    render(<ConsumptionSection order={order} />);
    expect(screen.getByText('Peito de frango')).toBeInTheDocument();
    expect(screen.getByText('R$ 30,00')).toBeInTheDocument();
    expect(screen.getByText('Preço ausente')).toBeInTheDocument();
  });

  it('registra consumo convertendo vírgula e omitindo opcionais vazios', async () => {
    const user = userEvent.setup();
    render(<ConsumptionSection order={baseOrder} />);
    await user.click(screen.getByRole('combobox', { name: 'Insumo consumido' }));
    await user.click(await screen.findByRole('option', { name: 'Peito de frango' }));
    await user.type(screen.getByLabelText('Quantidade'), '1,5');
    await user.type(screen.getByLabelText('Lote de origem'), 'L1');
    await user.click(screen.getByRole('button', { name: 'Registrar consumo' }));
    expect(mockAdd).toHaveBeenCalledWith({
      id: 'o1', ingredientId: 'ing-1', quantity: 1.5, unit: 'KG',
      sourceLot: 'L1',
    });
  });

  it('usa a unidade do insumo escolhido por padrão', async () => {
    const user = userEvent.setup();
    (useIngredients as jest.Mock).mockReturnValue({
      data: [{ id: 'ing-1', name: 'Peito de frango', unit: 'KG' }],
    });
    render(<ConsumptionSection order={baseOrder} />);
    await user.click(screen.getByRole('combobox', { name: 'Insumo consumido' }));
    await user.click(await screen.findByRole('option', { name: 'Peito de frango' }));
    expect(screen.getByRole('combobox', { name: 'Unidade' })).toHaveTextContent('kg');
  });

  it('marca consumo gerado pelo previsto com o selo Previsto', () => {
    const order = {
      ...baseOrder,
      consumptions: [{ ...baseOrder.consumptions[0], fromPlan: true, sourceLot: null }],
    };
    render(<ConsumptionSection order={order} />);
    expect(screen.getByText('Previsto')).toBeInTheDocument();
  });

  it('explica os consumos previstos quando lote em andamento ainda não tem consumo', () => {
    render(<ConsumptionSection order={{ ...baseOrder, consumptions: [] }} />);
    expect(
      screen.getByText(
        'Nenhum consumo registrado. Os consumos previstos são gerados ao iniciar o lote.',
      ),
    ).toBeInTheDocument();
  });

  it('mostra o 400 de conversão do backend e preserva os valores', async () => {
    mockAdd.mockRejectedValue({
      response: {
        data: { message: 'Conversão de massa para volume não suportada' },
        status: 400,
      },
    });
    const user = userEvent.setup();
    render(<ConsumptionSection order={baseOrder} />);
    await user.click(screen.getByRole('combobox', { name: 'Insumo consumido' }));
    await user.click(await screen.findByRole('option', { name: 'Peito de frango' }));
    await user.click(screen.getByRole('combobox', { name: 'Unidade' }));
    await user.click(await screen.findByRole('option', { name: 'l' }));
    await user.type(screen.getByLabelText('Quantidade'), '0,5');
    await user.click(screen.getByRole('button', { name: 'Registrar consumo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Conversão de massa para volume não suportada',
    );
    expect(screen.getByLabelText('Quantidade')).toHaveValue('0,5');
  });

  it('edita consumo e limpa a origem apagada', async () => {
    const user = userEvent.setup();
    render(<ConsumptionSection order={baseOrder} />);
    await user.click(
      screen.getByRole('button', { name: 'Editar Peito de frango' }),
    );
    const dialog = screen.getByRole('dialog');
    await user.clear(within(dialog).getByLabelText('Quantidade'));
    await user.type(within(dialog).getByLabelText('Quantidade'), '2');
    await user.clear(within(dialog).getByLabelText('Lote de origem'));
    await user.click(
      within(dialog).getByRole('button', { name: 'Salvar consumo' }),
    );
    expect(mockUpdate).toHaveBeenCalledWith({
      id: 'o1', consumptionId: 'c1', quantity: 2, unit: 'KG',
      sourceLot: '', notes: 'Resfriado',
    });
  });

  it('remove consumo com confirmação', async () => {
    const user = userEvent.setup();
    render(<ConsumptionSection order={baseOrder} />);
    await user.click(
      screen.getByRole('button', { name: 'Remover Peito de frango' }),
    );
    await user.click(screen.getByRole('button', { name: 'Remover' }));
    expect(mockRemove).toHaveBeenCalledWith({
      id: 'o1', consumptionId: 'c1',
    });
  });

  it('mostra a quantidade na unidade do insumo quando difere da consumida', () => {
    const order = {
      ...baseOrder,
      consumptions: [{
        ...baseOrder.consumptions[0],
        ingredientUnit: 'G' as const, quantity: 1.5, unit: 'KG' as const,
        quantityInIngredientUnit: 1500,
      }],
    };
    render(<ConsumptionSection order={order} />);
    expect(screen.getByText('1.500 g')).toBeInTheDocument();
    expect(screen.getByText('Consumido: 1,5 kg')).toBeInTheDocument();
  });

  it('não vaza erro do formulário de inclusão para a edição', async () => {
    const user = userEvent.setup();
    render(<ConsumptionSection order={baseOrder} />);
    await user.click(screen.getByRole('button', { name: 'Registrar consumo' }));
    expect(await screen.findByText('Escolha o insumo')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Editar Peito de frango' }),
    );
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).queryByText('Informe a quantidade (maior que zero)'),
    ).not.toBeInTheDocument();
  });

  it('não oferece escrita fora de IN_PROGRESS', () => {
    render(
      <ConsumptionSection order={{ ...baseOrder, status: 'CLOSED' }} />,
    );
    expect(screen.getByText('Peito de frango')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Registrar consumo' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Editar Peito de frango' }),
    ).not.toBeInTheDocument();
  });


  it('mostra a prévia do estoque e bloqueia consumo acima do saldo', async () => {
    const user = userEvent.setup();
    (useIngredients as jest.Mock).mockReturnValue({
      data: [
        { id: 'ing-1', name: 'Peito de frango', unit: 'KG', stock: 10 },
      ],
    });
    render(<ConsumptionSection order={baseOrder} />);

    await user.click(screen.getByRole('combobox', { name: 'Insumo consumido' }));
    await user.click(await screen.findByRole('option', { name: 'Peito de frango' }));
    await user.click(screen.getByRole('combobox', { name: 'Unidade' }));
    await user.click(await screen.findByRole('option', { name: 'kg' }));
    await user.type(screen.getByLabelText('Quantidade'), '12');

    expect(screen.getByText(/Estoque atual: 10 kg/)).toBeInTheDocument();
    expect(screen.getByText(/Estoque insuficiente para Peito de frango/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrar consumo' })).toBeDisabled();
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('mostra a prévia do saldo após consumo dentro do estoque', async () => {
    const user = userEvent.setup();
    (useIngredients as jest.Mock).mockReturnValue({
      data: [
        { id: 'ing-1', name: 'Peito de frango', unit: 'KG', stock: 10 },
      ],
    });
    render(<ConsumptionSection order={baseOrder} />);

    await user.click(screen.getByRole('combobox', { name: 'Insumo consumido' }));
    await user.click(await screen.findByRole('option', { name: 'Peito de frango' }));
    await user.click(screen.getByRole('combobox', { name: 'Unidade' }));
    await user.click(await screen.findByRole('option', { name: 'kg' }));
    await user.type(screen.getByLabelText('Quantidade'), '2,5');

    expect(screen.getByText(/Estoque atual: 10 kg/)).toBeInTheDocument();
    expect(screen.getByText(/após o consumo: 7,5 kg/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrar consumo' })).toBeEnabled();
    expect(screen.queryByText(/Estoque insuficiente/)).not.toBeInTheDocument();
  });

  it('exibe erros de campo devolvidos pelo backend no consumo', async () => {
    const user = userEvent.setup();
    mockAdd.mockRejectedValueOnce({
      response: {
        data: {
          message: 'Estoque insuficiente',
          fieldErrors: { quantity: 'Quantidade acima do saldo disponível' },
        },
      },
    });
    render(<ConsumptionSection order={baseOrder} />);

    await user.click(screen.getByRole('combobox', { name: 'Insumo consumido' }));
    await user.click(await screen.findByRole('option', { name: 'Peito de frango' }));
    await user.type(screen.getByLabelText('Quantidade'), '1');
    await user.click(screen.getByRole('button', { name: 'Registrar consumo' }));

    expect(
      await screen.findByText('Quantidade acima do saldo disponível'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Quantidade')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });
});
