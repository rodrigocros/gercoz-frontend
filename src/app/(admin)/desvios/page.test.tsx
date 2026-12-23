import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, within } from '@testing-library/react';
import DesviosPage from './page';
import { useCreateDeviation, useDeviations } from '@/hooks/use-deviations';
import { useProductionOrders } from '@/hooks/use-production';
import { useRouter, useSearchParams } from 'next/navigation';

jest.mock('@/hooks/use-deviations', () => ({
  useDeviations: jest.fn(),
  useCreateDeviation: jest.fn(),
}));

jest.mock('@/hooks/use-production', () => ({
  useProductionOrders: jest.fn(),
}));

jest.mock('@/hooks/use-ingredients', () => ({
  useIngredients: () => ({ data: [] }),
}));

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

const mockPush = jest.fn();
const mockCreate = jest.fn();

const orders = [
  { id: 'order-1', code: 'LOTE-1' },
  { id: 'order-2', code: 'LOTE-2' },
];

const devOpen = {
  id: 'dev-1',
  code: 'DV-2026-0001',
  status: 'OPEN',
  severity: 'HIGH',
  requirement: 'Temperatura da câmara',
  responsible: 'João',
  dueAt: '2099-12-20T10:00:00.000Z',
  newDueAt: null,
  openedAt: '2026-12-10T08:00:00.000Z',
  order: { id: 'order-1', code: 'LOTE-1' },
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(''));
  (useProductionOrders as jest.Mock).mockReturnValue({
    data: orders,
    isLoading: false,
    error: null,
  });
  (useDeviations as jest.Mock).mockReturnValue({
    data: [devOpen],
    isLoading: false,
    error: null,
  });
  (useCreateDeviation as jest.Mock).mockReturnValue({
    mutateAsync: mockCreate,
    isPending: false,
  });
});

describe('DesviosPage', () => {
  it('mostra código, requisito, gravidade, estado, responsável e lote', () => {
    render(<DesviosPage />);
    expect(screen.getByText('DV-2026-0001')).toBeInTheDocument();
    expect(screen.getByText('Temperatura da câmara')).toBeInTheDocument();
    expect(screen.getByText('Alta')).toBeInTheDocument();
    expect(screen.getByText('Aberto')).toBeInTheDocument();
    expect(screen.getByText('João')).toBeInTheDocument();
    expect(screen.getByText('LOTE-1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'DV-2026-0001' })).toHaveAttribute(
      'href',
      '/desvios/dev-1',
    );
  });

  it('associa cada cabeçalho de coluna com scope col', () => {
    render(<DesviosPage />);
    const headers = screen.getAllByRole('columnheader');
    expect(headers.length).toBeGreaterThan(0);
    headers.forEach((header) => {
      expect(header).toHaveAttribute('scope', 'col');
    });
  });

  it('marca Atrasado só quando o prazo efetivo venceu e o desvio não está encerrado', () => {
    (useDeviations as jest.Mock).mockReturnValue({
      data: [
        devOpen,
        {
          ...devOpen,
          id: 'dev-2',
          code: 'DV-2026-0002',
          newDueAt: '2099-01-01T00:00:00.000Z',
        },
        {
          ...devOpen,
          id: 'dev-3',
          code: 'DV-2026-0003',
          dueAt: '2020-01-01T00:00:00.000Z',
          newDueAt: null,
        },
        {
          ...devOpen,
          id: 'dev-4',
          code: 'DV-2026-0004',
          status: 'CLOSED',
          dueAt: '2020-01-01T00:00:00.000Z',
          newDueAt: null,
        },
      ],
      isLoading: false,
      error: null,
    });
    render(<DesviosPage />);
    expect(screen.getAllByText('Atrasado')).toHaveLength(1);
  });

  it('abre o diálogo com ?novo=1 e lote pré-selecionado', () => {
    (useSearchParams as jest.Mock).mockReturnValue(
      new URLSearchParams('novo=1&orderId=order-1'),
    );
    render(<DesviosPage />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      within(screen.getByRole('dialog')).getByRole('combobox', { name: 'Lote' }),
    ).toHaveTextContent('LOTE-1');
  });

  it('navega para o detalhe criado', async () => {
    (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams('novo=1'));
    mockCreate.mockResolvedValue({ id: 'dev-9' });
    const user = userEvent.setup();
    render(<DesviosPage />);

    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText('Requisito'), 'Temperatura');
    await user.click(dialog.getByRole('combobox', { name: 'Gravidade' }));
    await user.click(await screen.findByRole('option', { name: 'Alta' }));
    await user.type(dialog.getByLabelText('Descrição'), 'Falha detectada');
    await user.type(dialog.getByLabelText('Responsável'), 'João');
    await user.type(dialog.getByLabelText('Prazo'), '2026-12-20T10:00');
    await user.click(dialog.getByRole('button', { name: 'Abrir desvio' }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/desvios/dev-9'));
  });

  it('filtra por estado e gravidade', async () => {
    const user = userEvent.setup();
    render(<DesviosPage />);
    await user.click(screen.getByRole('combobox', { name: 'Estado' }));
    await user.click(await screen.findByRole('option', { name: 'Aberto' }));
    await user.click(screen.getByRole('combobox', { name: 'Gravidade' }));
    await user.click(await screen.findByRole('option', { name: 'Alta' }));
    expect(useDeviations).toHaveBeenLastCalledWith({
      status: 'OPEN',
      severity: 'HIGH',
      orderId: undefined,
    });
  });
});
