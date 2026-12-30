import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, within } from '@testing-library/react';
import InventarioDetalhePage from './page';
import { useInventoryCount, useCancelCount } from '@/hooks/use-inventory';
import { useAuth } from '@/contexts/auth-context';
import { useParams } from 'next/navigation';
import type { BlindCount, ManagerCount } from '@/types/inventory';

jest.mock('@/hooks/use-inventory', () => ({
  useInventoryCount: jest.fn(),
  useCancelCount: jest.fn(),
}));
jest.mock('@/contexts/auth-context', () => ({ useAuth: jest.fn() }));
jest.mock('next/navigation', () => ({ useParams: jest.fn() }));
jest.mock('../components/count-blind-view', () =>
  function CountBlindViewMock({ count }: { count: { id: string } }) {
    return <div data-testid="blind-view">{count.id}</div>;
  },
);
jest.mock('../components/count-manager-view', () =>
  function CountManagerViewMock({
    count,
  }: {
    count: { id: string };
    onRefresh?: () => void;
  }) {
    return <div data-testid="manager-view">{count.id}</div>;
  },
);

const mockCancel = jest.fn();
const mockRefetch = jest.fn();

const managerCount: ManagerCount = {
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
  items: [],
};

const blindCount: BlindCount = {
  id: 'count-1',
  type: 'DAILY',
  status: 'COUNTING',
  scheduledFor: null,
  cutoffAt: '2026-12-29T12:00:00.000Z',
  businessDate: '2026-12-29T12:00:00.000Z',
  notes: 'Contagem do dia',
  items: [],
};

const mockQuery = (data: ManagerCount | BlindCount) => {
  (useInventoryCount as jest.Mock).mockReturnValue({
    data,
    isLoading: false,
    isError: false,
    refetch: mockRefetch,
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  window.history.replaceState({}, '', '/inventario/count-1');
  (useParams as jest.Mock).mockReturnValue({ id: 'count-1' });
  (useAuth as jest.Mock).mockReturnValue({ user: { role: 'ADMIN' } });
  (useCancelCount as jest.Mock).mockReturnValue({
    mutateAsync: mockCancel,
    isPending: false,
  });
  mockCancel.mockResolvedValue({ ...managerCount, status: 'CANCELLED' });
  mockQuery(managerCount);
});

describe('InventarioDetalhePage', () => {
  it('ADMIN busca visão gerencial e mostra cabeçalho e cancelamento', () => {
    render(<InventarioDetalhePage />);
    expect(useInventoryCount).toHaveBeenCalledWith('count-1', 'manager');
    expect(screen.getByTestId('manager-view')).toHaveTextContent('count-1');
    expect(screen.queryByTestId('blind-view')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Contagem diária/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('Em contagem')).toBeInTheDocument();
    expect(screen.getByText('Contagem do dia')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Cancelar contagem' }),
    ).toBeInTheDocument();
  });

  it('CHEF também recebe visão gerencial e ação de cancelar', () => {
    (useAuth as jest.Mock).mockReturnValue({ user: { role: 'CHEF' } });
    render(<InventarioDetalhePage />);
    expect(useInventoryCount).toHaveBeenCalledWith('count-1', 'manager');
    expect(screen.getByTestId('manager-view')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Cancelar contagem' }),
    ).toBeInTheDocument();
  });

  it('COOK busca visão cega, sem ações gerenciais', () => {
    (useAuth as jest.Mock).mockReturnValue({ user: { role: 'COOK' } });
    mockQuery(blindCount);
    render(<InventarioDetalhePage />);
    expect(useInventoryCount).toHaveBeenCalledWith('count-1', 'blind');
    expect(screen.getByTestId('blind-view')).toHaveTextContent('count-1');
    expect(screen.queryByTestId('manager-view')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Cancelar contagem' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/esperado|saldo|divergência/i)).not.toBeInTheDocument();
  });

  it('cancela contagem após confirmação', async () => {
    const user = userEvent.setup();
    render(<InventarioDetalhePage />);

    await user.click(
      screen.getByRole('button', { name: 'Cancelar contagem' }),
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar cancelamento' }),
    );

    await waitFor(() => expect(mockCancel).toHaveBeenCalledWith('count-1'));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  it('exibe erro 409 ao cancelar contagem', async () => {
    const user = userEvent.setup();
    mockCancel.mockRejectedValueOnce({
      response: { status: 409, data: { message: 'Contagem já validada' } },
    });
    render(<InventarioDetalhePage />);

    await user.click(
      screen.getByRole('button', { name: 'Cancelar contagem' }),
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar cancelamento' }),
    );

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Contagem já validada',
    );
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('COOK ignora parâmetro ?view=manager na URL e continua em visão cega', () => {
    window.history.replaceState(
      {},
      '',
      '/inventario/count-1?view=manager',
    );
    (useAuth as jest.Mock).mockReturnValue({ user: { role: 'COOK' } });
    mockQuery(blindCount);
    render(<InventarioDetalhePage />);
    expect(useInventoryCount).toHaveBeenCalledWith('count-1', 'blind');
    expect(useInventoryCount).not.toHaveBeenCalledWith('count-1', 'manager');
    expect(screen.getByTestId('blind-view')).toBeInTheDocument();
    expect(screen.queryByTestId('manager-view')).not.toBeInTheDocument();
  });

  it('mostra carregamento durante inicialização da autenticação sem alerta de acesso restrito', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isInitializing: true,
      isReady: false,
    });
    render(<InventarioDetalhePage />);
    expect(screen.getByText('Carregando...')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(useInventoryCount).toHaveBeenCalledWith('', 'blind');
  });

  it('mostra erro de carregamento e link de volta', () => {
    (useInventoryCount as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: {
        response: { status: 404, data: { message: 'Contagem não encontrada' } },
      },
      refetch: mockRefetch,
    });
    render(<InventarioDetalhePage />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Contagem não encontrada',
    );
    expect(screen.getByRole('link', { name: /Voltar para inventário/i })).toHaveAttribute(
      'href',
      '/inventario',
    );
  });
});
