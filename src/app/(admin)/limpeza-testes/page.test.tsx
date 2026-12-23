import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LimpezaDeTestesPage from './page';
import { api } from '@/lib/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn() },
}));

const renderPage = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return render(<LimpezaDeTestesPage />, { wrapper });
};

const counts = {
  suppliers: 1,
  ingredients: 2,
  yieldCatalogFactors: 0,
  technicalSheets: 0,
  productionOrders: 0,
  products: 0,
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('LimpezaDeTestesPage', () => {
  it('valida que o prefixo começa com TESTE antes de consultar', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(
      screen.getByLabelText('Prefixo dos registros de teste'),
      'PRODUTO',
    );
    await user.click(screen.getByRole('button', { name: 'Pré-visualizar' }));

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent('O prefixo precisa começar com TESTE');
    expect(api.get).not.toHaveBeenCalled();

    await user.clear(
      screen.getByLabelText('Prefixo dos registros de teste'),
    );
    await user.click(screen.getByRole('button', { name: 'Pré-visualizar' }));
    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent('Informe o prefixo dos registros de teste');
    expect(api.get).not.toHaveBeenCalled();
  });

  it('mostra a prévia por tipo e arquiva após confirmação', async () => {
    const user = userEvent.setup();
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: {
        prefix: 'TESTE_PIZZA',
        counts,
        samples: {
          suppliers: ['TESTE_PIZZA Fornecedor'],
          ingredients: ['TESTE_PIZZA Farinha', 'TESTE_PIZZA Molho'],
          yieldCatalogFactors: [],
          technicalSheets: [],
          productionOrders: [],
          products: [],
        },
      },
    });
    (api.post as jest.Mock).mockResolvedValueOnce({
      data: {
        prefix: 'TESTE_PIZZA',
        archivedAt: '2026-12-22T10:00:00.000Z',
        counts,
      },
    });
    renderPage();

    await user.type(
      screen.getByLabelText('Prefixo dos registros de teste'),
      'TESTE_PIZZA',
    );
    await user.click(screen.getByRole('button', { name: 'Pré-visualizar' }));

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith('/test-cleanup/preview', {
        params: { prefix: 'TESTE_PIZZA' },
      }),
    );
    expect(
      await screen.findByText('3 registro(s) encontrado(s) para arquivamento.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Fornecedores')).toBeInTheDocument();
    expect(screen.getByText('TESTE_PIZZA Fornecedor')).toBeInTheDocument();
    expect(
      screen.getByText('TESTE_PIZZA Farinha · TESTE_PIZZA Molho'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Arquivar registros' }));
    expect(
      screen.getByRole('heading', { name: 'Arquivar registros de teste?' }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Arquivar' }),
    );

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/test-cleanup/archive', {
        prefix: 'TESTE_PIZZA',
      }),
    );
    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent('Registros arquivados — TESTE_PIZZA');
    expect(screen.getByRole('status')).toHaveTextContent('Fornecedores: 1');
    expect(screen.getByRole('status')).toHaveTextContent('Insumos: 2');
  });

  it('mostra o erro do backend sem fechar a confirmação', async () => {
    const user = userEvent.setup();
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: {
        prefix: 'TESTE_PIZZA',
        counts,
        samples: {
          suppliers: [],
          ingredients: [],
          yieldCatalogFactors: [],
          technicalSheets: [],
          productionOrders: [],
          products: [],
        },
      },
    });
    (api.post as jest.Mock).mockRejectedValueOnce({
      response: { data: { message: 'Falha ao arquivar registros' } },
    });
    renderPage();

    await user.type(
      screen.getByLabelText('Prefixo dos registros de teste'),
      'TESTE_PIZZA',
    );
    await user.click(screen.getByRole('button', { name: 'Pré-visualizar' }));
    await user.click(
      await screen.findByRole('button', { name: 'Arquivar registros' }),
    );
    await user.click(screen.getByRole('button', { name: 'Arquivar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Falha ao arquivar registros',
    );
    expect(
      screen.getByRole('heading', { name: 'Arquivar registros de teste?' }),
    ).toBeInTheDocument();
  });
});
