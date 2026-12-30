import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, within } from '@testing-library/react';
import CountManagerView from './count-manager-view';
import {
  useExcludeItem,
  useRequestRecount,
  useValidateCount,
} from '@/hooks/use-inventory';
import type { ManagerCount, ManagerCountItem } from '@/types/inventory';

jest.mock('@/hooks/use-inventory', () => ({
  useRequestRecount: jest.fn(),
  useExcludeItem: jest.fn(),
  useValidateCount: jest.fn(),
}));

const mockRequestRecount = jest.fn();
const mockExcludeItem = jest.fn();
const mockValidate = jest.fn();

const baseItem = (overrides: Partial<ManagerCountItem> = {}): ManagerCountItem => ({
  id: 'ci-1',
  itemId: 'frango',
  status: 'COUNTED',
  expectedQuantity: 10,
  countedQuantity: 8,
  countedUnit: 'KG',
  countedUnitCost: null,
  countedBy: 'u1',
  countedAt: '2026-12-29T10:00:00.000Z',
  recountQuantity: null,
  recountBy: null,
  recountAt: null,
  movedDuringCount: false,
  movementNote: null,
  divergenceQuantity: null,
  adjustmentQuantity: null,
  adjustmentApprovedBy: null,
  adjustmentApprovedAt: null,
  adjustmentMovementId: null,
  adjustmentReason: null,
  exclusionReason: null,
  notes: null,
  item: {
    id: 'item-1',
    name: 'Frango',
    unit: 'KG',
    stock: 8,
    costPrice: 20,
    categoryId: 'cat-1',
    categoryName: 'Carnes',
    storageSector: 'Câmara fria',
  },
  ...overrides,
});

const makeCount = (items: ManagerCountItem[]): ManagerCount => ({
  id: 'count-1',
  restaurantId: 'r1',
  type: 'DAILY',
  status: 'COUNTING',
  scheduledFor: null,
  cutoffAt: '2026-12-29T12:00:00.000Z',
  businessDate: '2026-12-29T12:00:00.000Z',
  createdBy: 'gerente-1',
  validatedBy: null,
  validatedAt: null,
  notes: 'Contagem do dia',
  items,
});

const frango = baseItem();
const arroz = baseItem({
  id: 'ci-2',
  itemId: 'arroz',
  expectedQuantity: 5,
  countedQuantity: 7,
  countedUnit: 'KG',
  item: {
    id: 'item-2',
    name: 'Arroz',
    unit: 'KG',
    stock: 7,
    costPrice: 10,
    categoryId: 'cat-2',
    categoryName: 'Grãos',
    storageSector: 'Estoque seco',
  },
});

beforeEach(() => {
  jest.clearAllMocks();
  mockRequestRecount.mockResolvedValue({});
  mockExcludeItem.mockResolvedValue({});
  mockValidate.mockResolvedValue({ status: 'VALIDATED' });
  (useRequestRecount as jest.Mock).mockReturnValue({
    mutateAsync: mockRequestRecount,
    isPending: false,
  });
  (useExcludeItem as jest.Mock).mockReturnValue({
    mutateAsync: mockExcludeItem,
    isPending: false,
  });
  (useValidateCount as jest.Mock).mockReturnValue({
    mutateAsync: mockValidate,
    isPending: false,
  });
});

describe('CountManagerView', () => {
  it('mostra esperado × contado × divergência, movimentado, recontagem, exclusão e ajuste', () => {
    const count = makeCount([
      baseItem({
        movedDuringCount: true,
        movementNote: 'Venda autorizada por Ana',
      }),
      baseItem({
        id: 'ci-2',
        itemId: 'arroz',
        item: { ...baseItem().item!, id: 'item-2', name: 'Arroz' },
        expectedQuantity: 5,
        countedQuantity: 4,
        recountQuantity: 6,
        recountBy: 'user-2',
        recountAt: '2026-12-29T11:00:00.000Z',
        status: 'RECOUNT_REQUIRED',
      }),
      baseItem({
        id: 'ci-3',
        itemId: 'sal',
        item: { ...baseItem().item!, id: 'item-3', name: 'Sal', unit: 'UN' },
        expectedQuantity: 3,
        countedQuantity: 1,
        status: 'EXCLUDED',
        exclusionReason: 'Item em falta',
      }),
      baseItem({
        id: 'ci-4',
        itemId: 'acucar',
        item: {
          ...baseItem().item!,
          id: 'item-4',
          name: 'Açúcar',
          costPrice: 3,
        },
        expectedQuantity: 2,
        countedQuantity: 4,
        divergenceQuantity: 2,
        adjustmentQuantity: 2,
        adjustmentApprovedBy: 'gestor-1',
        adjustmentApprovedAt: '2026-12-29T11:30:00.000Z',
        adjustmentMovementId: 'mov-1',
        adjustmentReason: 'Ajuste autorizado',
        status: 'VALIDATED',
        notes: 'Conferido com o gerente',
      }),
    ]);

    render(<CountManagerView count={count} />);

    expect(screen.getByTestId('manager-expected-frango')).toHaveTextContent('10');
    expect(screen.getByTestId('manager-counted-frango')).toHaveTextContent('8');
    expect(screen.getByTestId('manager-divergence-frango')).toHaveTextContent(
      '-2',
    );
    expect(
      screen.getByTestId('manager-divergence-acucar'),
    ).toHaveTextContent('+2');

    expect(
      screen.getByText('Movimentado durante o inventário'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Venda autorizada por Ana/)).toBeInTheDocument();
    const frangoRow = screen.getByTestId('manager-item-frango');
    expect(within(frangoRow).getByText(/Estoque atual: 8 kg/)).toBeInTheDocument();
    expect(within(frangoRow).getByText(/Custo: R\$ 20,00/)).toBeInTheDocument();
    expect(screen.getByText(/Recontagem: 6 kg/)).toBeInTheDocument();
    expect(screen.getByText(/user-2/)).toBeInTheDocument();
    expect(screen.getByText(/Motivo da exclusão: Item em falta/)).toBeInTheDocument();
    expect(screen.getByText(/Aprovado por gestor-1/)).toBeInTheDocument();
    expect(screen.getByText(/mov-1/)).toBeInTheDocument();
    expect(screen.getByText('Motivo do ajuste: Ajuste autorizado')).toBeInTheDocument();
    expect(
      screen.getByText('Observação do contador: Conferido com o gerente'),
    ).toBeInTheDocument();
    expect(screen.getByText('Recontagem solicitada')).toBeInTheDocument();
  });

  it('valida aprovando ajuste individual com motivo e envia payload esperado', async () => {
    const user = userEvent.setup();
    render(<CountManagerView count={makeCount([frango, arroz])} />);

    await user.type(
      screen.getByLabelText('Motivo do ajuste de Frango'),
      'Quebra de estoque',
    );
    await user.click(screen.getByRole('button', { name: 'Validar contagem' }));
    await user.click(
      await screen.findByRole('button', { name: 'Confirmar validação' }),
    );

    await waitFor(() =>
      expect(mockValidate).toHaveBeenCalledWith({
        id: 'count-1',
        approveAdjustments: true,
        itemAdjustments: [
          { itemId: 'frango', approve: true, reason: 'Quebra de estoque' },
        ],
      }),
    );
  });

  it('permite rejeitar ajuste individual e enviar approve false', async () => {
    const user = userEvent.setup();
    render(<CountManagerView count={makeCount([frango, arroz])} />);

    const arrozCheckbox = screen.getByRole('checkbox', {
      name: 'Aprovar ajuste de Arroz',
    });
    expect(arrozCheckbox).toBeChecked();
    await user.click(arrozCheckbox);
    expect(arrozCheckbox).not.toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Validar contagem' }));
    await user.click(
      await screen.findByRole('button', { name: 'Confirmar validação' }),
    );

    await waitFor(() =>
      expect(mockValidate).toHaveBeenCalledWith({
        id: 'count-1',
        approveAdjustments: true,
        itemAdjustments: [{ itemId: 'arroz', approve: false }],
      }),
    );
  });

  it('permite desativar aprovação em lote', async () => {
    const user = userEvent.setup();
    render(<CountManagerView count={makeCount([frango, arroz])} />);

    await user.click(screen.getByRole('button', { name: 'Validar contagem' }));
    const batch = await screen.findByRole('checkbox', {
      name: 'Aprovar todos os ajustes em lote',
    });
    expect(batch).toBeChecked();
    await user.click(batch);
    await user.click(screen.getByRole('button', { name: 'Confirmar validação' }));

    await waitFor(() =>
      expect(mockValidate).toHaveBeenCalledWith({
        id: 'count-1',
        approveAdjustments: false,
      }),
    );
  });

  it('exige motivo não em branco para excluir item', async () => {
    const user = userEvent.setup();
    render(<CountManagerView count={makeCount([frango])} />);

    await user.click(
      screen.getByRole('button', { name: 'Excluir item Frango' }),
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar exclusão' }),
    );

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Informe o motivo',
    );
    expect(mockExcludeItem).not.toHaveBeenCalled();

    await user.type(
      within(dialog).getByLabelText('Motivo da exclusão'),
      'Item em falta',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar exclusão' }),
    );

    await waitFor(() =>
      expect(mockExcludeItem).toHaveBeenCalledWith({
        id: 'count-1',
        itemId: 'frango',
        reason: 'Item em falta',
      }),
    );
  });

  it('pede recontagem com motivo opcional', async () => {
    const user = userEvent.setup();
    render(<CountManagerView count={makeCount([frango])} />);

    await user.click(
      screen.getByRole('button', { name: 'Pedir recontagem de Frango' }),
    );
    const dialog = await screen.findByRole('dialog');
    await user.type(
      within(dialog).getByLabelText('Motivo da recontagem (opcional)'),
      'Divergência alta',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Solicitar recontagem' }),
    );

    await waitFor(() =>
      expect(mockRequestRecount).toHaveBeenCalledWith({
        id: 'count-1',
        itemId: 'frango',
        reason: 'Divergência alta',
      }),
    );
  });

  it('mostra aviso de não contados e bloqueia validação sem custo de SKU sem custo', async () => {
    const user = userEvent.setup();
    const semCusto = baseItem({
      itemId: 'farinha',
      expectedQuantity: 0,
      countedQuantity: 5,
      countedUnit: 'KG',
      item: {
        ...baseItem().item!,
        id: 'item-farinha',
        name: 'Farinha',
        unit: 'KG',
        stock: 0,
        costPrice: 0,
      },
    });
    const naoContado = baseItem({
      id: 'ci-2',
      itemId: 'sal',
      expectedQuantity: 9,
      countedQuantity: null,
      countedUnit: null,
      status: 'PENDING',
      item: {
        ...baseItem().item!,
        id: 'item-sal',
        name: 'Sal',
        unit: 'UN',
        stock: 9,
        costPrice: 2,
      },
    });

    render(<CountManagerView count={makeCount([semCusto, naoContado])} />);

    await user.click(screen.getByRole('button', { name: 'Validar contagem' }));
    const dialog = await screen.findByRole('dialog');

    expect(
      within(dialog).getByText(/Itens não contados não serão zerados/),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/bloqueiam o fechamento mensal/),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/contagem será validada — e ficará não editável/),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Sal')).toBeInTheDocument();
    const costInput = within(dialog).getByLabelText(
      'Custo unitário do saldo inicial de Farinha',
    );

    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar validação' }),
    );
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Informe o custo unitário para dar entrada no saldo inicial de Farinha',
    );
    expect(mockValidate).not.toHaveBeenCalled();

    await user.type(costInput, '2,5');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar validação' }),
    );

    await waitFor(() =>
      expect(mockValidate).toHaveBeenCalledWith({
        id: 'count-1',
        approveAdjustments: true,
        itemAdjustments: [
          { itemId: 'farinha', approve: true, unitCost: 2.5 },
        ],
      }),
    );
  });

  it('exibe erro 409 da validação e solicita atualização', async () => {
    const user = userEvent.setup();
    const onRefresh = jest.fn();
    mockValidate.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          message:
            'Item Frango movimentado durante a contagem; registre nova contagem antes de validar',
        },
      },
    });
    render(<CountManagerView count={makeCount([frango])} onRefresh={onRefresh} />);

    await user.click(screen.getByRole('button', { name: 'Validar contagem' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar validação' }),
    );

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Item Frango movimentado durante a contagem',
    );
    expect(onRefresh).toHaveBeenCalled();
  });

  it('ignora divergenceQuantity obsoleto e usa a leitura mais recente (recontagem 0 vs esperado 0)', async () => {
    const user = userEvent.setup();
    const stale = baseItem({
      id: 'ci-stale',
      itemId: 'agua',
      expectedQuantity: 0,
      countedQuantity: 5,
      countedUnit: 'KG',
      recountQuantity: 0,
      divergenceQuantity: 5,
      item: {
        ...baseItem().item!,
        id: 'item-agua',
        name: 'Água',
        unit: 'KG',
        stock: 5,
        costPrice: 0,
      },
    });
    render(<CountManagerView count={makeCount([stale])} />);

    expect(screen.getByTestId('manager-divergence-agua')).toHaveTextContent('0');
    expect(
      screen.queryByLabelText('Custo unitário do saldo inicial de Água'),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Validar contagem' }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).queryByLabelText('Custo unitário do saldo inicial de Água'),
    ).not.toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar validação' }),
    );

    await waitFor(() =>
      expect(mockValidate).toHaveBeenCalledWith({
        id: 'count-1',
        approveAdjustments: true,
      }),
    );
  });

  it('detecta divergência positiva após recontagem que cruza o esperado e exige custo para SKU sem custo', async () => {
    const user = userEvent.setup();
    const crossing = baseItem({
      id: 'ci-oleo',
      itemId: 'oleo',
      expectedQuantity: 4,
      countedQuantity: 2,
      countedUnit: 'L',
      recountQuantity: 6,
      divergenceQuantity: -2,
      item: {
        ...baseItem().item!,
        id: 'item-oleo',
        name: 'Óleo',
        unit: 'L',
        stock: 6,
        costPrice: 0,
      },
    });
    render(<CountManagerView count={makeCount([crossing])} />);

    expect(screen.getByTestId('manager-divergence-oleo')).toHaveTextContent('+2');

    await user.click(screen.getByRole('button', { name: 'Validar contagem' }));
    const dialog = await screen.findByRole('dialog');
    const costInput = within(dialog).getByLabelText(
      'Custo unitário do saldo inicial de Óleo',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar validação' }),
    );
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Informe o custo unitário para dar entrada no saldo inicial de Óleo',
    );
    expect(mockValidate).not.toHaveBeenCalled();

    await user.type(costInput, '3,5');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar validação' }),
    );
    await waitFor(() =>
      expect(mockValidate).toHaveBeenCalledWith({
        id: 'count-1',
        approveAdjustments: true,
        itemAdjustments: [{ itemId: 'oleo', approve: true, unitCost: 3.5 }],
      }),
    );
  });

  it('não valida custo nem inclui unitCost quando o ajuste individual é rejeitado', async () => {
    const user = userEvent.setup();
    const semCusto = baseItem({
      itemId: 'farinha',
      expectedQuantity: 0,
      countedQuantity: 5,
      countedUnit: 'KG',
      item: {
        ...baseItem().item!,
        id: 'item-farinha',
        name: 'Farinha',
        unit: 'KG',
        stock: 0,
        costPrice: 0,
      },
    });
    render(<CountManagerView count={makeCount([semCusto])} />);

    await user.click(
      screen.getByRole('checkbox', { name: 'Aprovar ajuste de Farinha' }),
    );
    await user.type(
      screen.getByLabelText('Custo unitário do saldo inicial de Farinha'),
      'abc',
    );
    await user.click(screen.getByRole('button', { name: 'Validar contagem' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar validação' }),
    );

    await waitFor(() =>
      expect(mockValidate).toHaveBeenCalledWith({
        id: 'count-1',
        approveAdjustments: true,
        itemAdjustments: [{ itemId: 'farinha', approve: false }],
      }),
    );
  });
});
