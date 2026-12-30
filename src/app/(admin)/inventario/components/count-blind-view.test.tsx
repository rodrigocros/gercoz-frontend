import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, within } from '@testing-library/react';
import CountBlindView from './count-blind-view';
import { useCountItem } from '@/hooks/use-inventory';
import type { BlindCount, BlindCountItem } from '@/types/inventory';

jest.mock('@/hooks/use-inventory', () => ({
  useCountItem: jest.fn(),
}));

const mockCountItem = jest.fn();

const pendingItem: BlindCountItem = {
  itemId: 'frango',
  name: 'Frango',
  unit: 'KG',
  status: 'PENDING',
  countedQuantity: null,
  recountQuantity: null,
  notes: null,
  countedAt: null,
};

const zeroItem: BlindCountItem = {
  itemId: 'agua',
  name: 'Água',
  unit: 'UN',
  status: 'COUNTED',
  countedQuantity: 0,
  recountQuantity: null,
  notes: null,
  countedAt: '2026-12-29T10:00:00.000Z',
};

const recountItem: BlindCountItem = {
  itemId: 'arroz',
  name: 'Arroz',
  unit: 'KG',
  status: 'RECOUNT_REQUIRED',
  countedQuantity: 3,
  recountQuantity: null,
  notes: 'Recontar por divergência',
  countedAt: '2026-12-29T10:05:00.000Z',
};

const recountedItem: BlindCountItem = {
  itemId: 'feijao',
  name: 'Feijão',
  unit: 'KG',
  status: 'COUNTED',
  countedQuantity: 10,
  recountQuantity: 4,
  notes: null,
  countedAt: '2026-12-29T10:10:00.000Z',
  recountAt: '2026-12-29T10:20:00.000Z',
};

const zeroRecountItem: BlindCountItem = {
  itemId: 'cafe',
  name: 'Café',
  unit: 'KG',
  status: 'COUNTED',
  countedQuantity: 2,
  recountQuantity: 0,
  notes: null,
  countedAt: '2026-12-29T10:10:00.000Z',
  recountAt: '2026-12-29T10:20:00.000Z',
};

const makeCount = (items: BlindCountItem[]): BlindCount => ({
  id: 'count-1',
  type: 'DAILY',
  status: 'COUNTING',
  scheduledFor: null,
  cutoffAt: '2026-12-29T12:00:00.000Z',
  businessDate: '2026-12-29T12:00:00.000Z',
  notes: null,
  items,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockCountItem.mockResolvedValue({ status: 'COUNTED' });
  (useCountItem as jest.Mock).mockReturnValue({
    mutateAsync: mockCountItem,
    isPending: false,
  });
});

describe('CountBlindView', () => {
  it('nunca exibe esperado, saldo, divergência ou estoque mesmo se vierem no objeto', () => {
    const rogueItem = {
      ...pendingItem,
      expectedQuantity: 99,
      stock: 88,
      divergenceQuantity: 77,
      item: { costPrice: 55, stock: 66 },
    } as unknown as BlindCountItem;
    render(<CountBlindView count={makeCount([rogueItem])} />);

    const row = screen.getByTestId('blind-item-frango');
    expect(within(row).getByText('Frango')).toBeInTheDocument();
    expect(within(row).getByText('Não contado')).toBeInTheDocument();
    expect(
      screen.queryByText(/esperado|saldo|divergência|estoque/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('99')).not.toBeInTheDocument();
    expect(screen.queryByText('88')).not.toBeInTheDocument();
    expect(screen.queryByText('77')).not.toBeInTheDocument();
  });

  it('distingue 0 (zero contado) de Não contado', () => {
    render(<CountBlindView count={makeCount([pendingItem, zeroItem])} />);

    const pendingRow = screen.getByTestId('blind-item-frango');
    const zeroRow = screen.getByTestId('blind-item-agua');

    expect(within(pendingRow).getByText('Não contado')).toBeInTheDocument();
    expect(
      within(pendingRow).queryByText('0 (zero contado)'),
    ).not.toBeInTheDocument();
    expect(
      within(zeroRow).getByText('0 (zero contado)'),
    ).toBeInTheDocument();
    expect(within(zeroRow).queryByText('Não contado')).not.toBeInTheDocument();
  });

  it('salva quantidade com vírgula, unidade do item e observações', async () => {
    const user = userEvent.setup();
    render(<CountBlindView count={makeCount([pendingItem])} />);

    await user.type(screen.getByLabelText('Quantidade de Frango'), '2,5');
    await user.type(
      screen.getByLabelText('Observações de Frango'),
      'Pesado na balança',
    );
    await user.click(
      screen.getByRole('button', { name: 'Salvar contagem de Frango' }),
    );

    await waitFor(() =>
      expect(mockCountItem).toHaveBeenCalledWith({
        id: 'count-1',
        itemId: 'frango',
        quantity: 2.5,
        unit: 'KG',
        notes: 'Pesado na balança',
      }),
    );
  });

  it('aceita zero como quantidade contada válida', async () => {
    const user = userEvent.setup();
    render(<CountBlindView count={makeCount([zeroItem])} />);

    await user.clear(screen.getByLabelText('Quantidade de Água'));
    await user.type(screen.getByLabelText('Quantidade de Água'), '0');
    await user.click(
      screen.getByRole('button', { name: 'Salvar contagem de Água' }),
    );

    await waitFor(() =>
      expect(mockCountItem).toHaveBeenCalledWith({
        id: 'count-1',
        itemId: 'agua',
        quantity: 0,
        unit: 'UN',
      }),
    );
  });

  it('permite recontagem de item RECOUNT_REQUIRED mostrando motivo e enviando recount', async () => {
    const user = userEvent.setup();
    render(<CountBlindView count={makeCount([recountItem])} />);

    expect(screen.getByText('Recontagem solicitada')).toBeInTheDocument();
    expect(screen.getByText(/Recontar por divergência/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Quantidade de Arroz'), '4');
    await user.click(
      screen.getByRole('button', { name: 'Salvar recontagem de Arroz' }),
    );

    await waitFor(() =>
      expect(mockCountItem).toHaveBeenCalledWith({
        id: 'count-1',
        itemId: 'arroz',
        quantity: 4,
        unit: 'KG',
        recount: true,
      }),
    );
  });

  it('rejeita quantidade inválida sem chamar o backend', async () => {
    const user = userEvent.setup();
    render(<CountBlindView count={makeCount([pendingItem])} />);

    await user.type(screen.getByLabelText('Quantidade de Frango'), 'abc');
    await user.click(
      screen.getByRole('button', { name: 'Salvar contagem de Frango' }),
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Quantidade inválida');
    expect(mockCountItem).not.toHaveBeenCalled();
  });

  it('após recontagem concluída exibe a quantidade recontada e zero contado, com marcador Recontado', () => {
    render(
      <CountBlindView count={makeCount([recountedItem, zeroRecountItem])} />,
    );

    const recountedRow = screen.getByTestId('blind-item-feijao');
    expect(within(recountedRow).getByText(/Contado: 4 KG/)).toBeInTheDocument();
    expect(within(recountedRow).getByText('Recontado')).toBeInTheDocument();
    expect(within(recountedRow).queryByText(/10/)).not.toBeInTheDocument();
    expect(
      within(recountedRow).getByLabelText('Quantidade de Feijão'),
    ).toHaveValue('4');

    const zeroRow = screen.getByTestId('blind-item-cafe');
    expect(
      within(zeroRow).getByText('0 (zero contado)'),
    ).toBeInTheDocument();
    expect(within(zeroRow).getByText('Recontado')).toBeInTheDocument();
    expect(within(zeroRow).queryByText(/Contado: 2/)).not.toBeInTheDocument();
    expect(within(zeroRow).getByLabelText('Quantidade de Café')).toHaveValue(
      '0',
    );
  });

  it('ao reeditar item já recontado envia recount:true com a nova quantidade', async () => {
    const user = userEvent.setup();
    render(<CountBlindView count={makeCount([recountedItem])} />);

    const input = screen.getByLabelText('Quantidade de Feijão');
    await user.clear(input);
    await user.type(input, '5');
    await user.click(
      screen.getByRole('button', { name: 'Salvar contagem de Feijão' }),
    );

    await waitFor(() =>
      expect(mockCountItem).toHaveBeenCalledWith({
        id: 'count-1',
        itemId: 'feijao',
        quantity: 5,
        unit: 'KG',
        recount: true,
      }),
    );
  });

  it('exibe rótulo neutro para observação/motivo da recontagem', () => {
    render(<CountBlindView count={makeCount([recountItem])} />);
    expect(
      screen.getByText('Observação/Motivo: Recontar por divergência'),
    ).toBeInTheDocument();
  });

  it('exibe erro por item devolvido pelo backend', async () => {
    const user = userEvent.setup();
    mockCountItem.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Item já validado na contagem' },
      },
    });
    render(<CountBlindView count={makeCount([pendingItem])} />);

    await user.type(screen.getByLabelText('Quantidade de Frango'), '2');
    await user.click(
      screen.getByRole('button', { name: 'Salvar contagem de Frango' }),
    );

    const row = screen.getByTestId('blind-item-frango');
    expect(await within(row).findByRole('alert')).toHaveTextContent(
      'Item já validado na contagem',
    );
  });
});
