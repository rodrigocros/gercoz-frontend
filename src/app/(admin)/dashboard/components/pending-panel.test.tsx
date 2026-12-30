import { render, screen, within } from '@testing-library/react';
import PendingPanel, {
  PENDING_TYPE_LABELS,
} from './pending-panel';
import {
  PENDING_TYPES,
  useDashboardPending,
  type PendingGroup,
} from '@/hooks/use-dashboard';

jest.mock('@/hooks/use-dashboard', () => {
  const actual = jest.requireActual('@/hooks/use-dashboard');
  return {
    ...actual,
    useDashboardPending: jest.fn(),
  };
});

const makeGroup = (
  type: PendingGroup['type'],
  count: number,
  items: PendingGroup['items'] = [],
): PendingGroup => ({ type, count, items });

const allEmptyGroups = (): PendingGroup[] =>
  PENDING_TYPES.map((type) => makeGroup(type, 0, []));

beforeEach(() => {
  jest.clearAllMocks();
});

describe('PendingPanel', () => {
  it('mapeia os 12 tipos de pendência para rótulos em pt-BR', () => {
    expect(Object.keys(PENDING_TYPE_LABELS).sort()).toEqual(
      [...PENDING_TYPES].sort(),
    );
    expect(PENDING_TYPE_LABELS).toEqual({
      SEM_FICHA: 'Sem ficha',
      SEM_CUSTO: 'Sem custo cadastrado',
      SEM_PRECO: 'Sem preço',
      SEM_ESTOQUE: 'Sem estoque',
      SEM_ESTOQUE_MINIMO: 'Sem estoque mínimo',
      DIVERGENCIA_INVENTARIO: 'Divergência de inventário',
      LOTE_SEM_CONSUMO: 'Lote sem consumo',
      CONSUMO_DIVERGENTE: 'Consumo divergente',
      LOTE_ABERTO: 'Lote aberto',
      PERIODO_ABERTO: 'Período aberto',
      CONTAGEM_PENDENTE: 'Contagem pendente',
      PEDIDO_PENDENTE: 'Pedido pendente',
    });
  });

  it('lista grupos não vazios com contadores, itens, detalhes e links', () => {
    (useDashboardPending as jest.Mock).mockReturnValue({
      data: [
        makeGroup('SEM_CUSTO', 1, [
          {
            id: 'p2',
            name: 'Água',
            link: '/products?itemId=p2',
            detail: 'Custo não cadastrado',
          },
        ]),
        makeGroup('SEM_ESTOQUE_MINIMO', 0, []),
        makeGroup('PEDIDO_PENDENTE', 2, [
          {
            id: 'po1',
            name: 'Pedido #1',
            link: '/pedidos-compra/po1',
            detail: 'Aguardando aprovação',
          },
          {
            id: 'po2',
            name: 'Pedido #2',
            link: '/pedidos-compra/po2',
            detail: 'Aguardando recebimento',
          },
        ]),
      ],
      isLoading: false,
      isError: false,
    });

    render(<PendingPanel />);

    expect(screen.getByTestId('pending-total')).toHaveTextContent(
      '3 pendências',
    );
    const custo = screen.getByRole('region', {
      name: 'Sem custo cadastrado',
    });
    const linkAgua = within(custo).getByRole('link', { name: 'Água' });
    expect(linkAgua).toHaveAttribute('href', '/products?itemId=p2');
    expect(within(custo).getByText('Custo não cadastrado')).toBeInTheDocument();

    const pedidos = screen.getByRole('region', { name: 'Pedido pendente' });
    expect(within(pedidos).getByText('2')).toBeInTheDocument();
    expect(within(pedidos).getByRole('link', { name: 'Pedido #1' })).toHaveAttribute(
      'href',
      '/pedidos-compra/po1',
    );
    expect(within(pedidos).getByText('Aguardando recebimento')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Sem estoque mínimo' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Pendências globais do restaurante, não filtradas pelo período.',
      ),
    ).toBeInTheDocument();
  });

  it('renderiza todos os tipos quando presentes e usa os rótulos corretos', () => {
    const groups = PENDING_TYPES.map((type, index) =>
      makeGroup(type, 1, [
        {
          id: `item-${index}`,
          name: `Item ${index}`,
          link: `/destino/${index}`,
          detail: `Detalhe ${index}`,
        },
      ]),
    );
    (useDashboardPending as jest.Mock).mockReturnValue({
      data: groups,
      isLoading: false,
      isError: false,
    });

    render(<PendingPanel />);

    PENDING_TYPES.forEach((type, index) => {
      const region = screen.getByRole('region', {
        name: PENDING_TYPE_LABELS[type],
      });
      expect(region).toBeInTheDocument();
      expect(
        within(region).getByRole('link', { name: `Item ${index}` }),
      ).toHaveAttribute('href', `/destino/${index}`);
    });
    expect(screen.getByTestId('pending-total')).toHaveTextContent(
      '12 pendências',
    );
  });

  it('renderiza links reais do backend /inventario/:id e normaliza legado /inventario/contagens/:id', () => {
    (useDashboardPending as jest.Mock).mockReturnValue({
      data: [
        makeGroup('DIVERGENCIA_INVENTARIO', 2, [
          {
            id: 'c1',
            name: 'Contagem aberta',
            link: '/inventario/c1',
            detail: 'Contagem aberta',
          },
          {
            id: 'c2',
            name: 'Contagem legada',
            link: '/inventario/contagens/c2',
            detail: 'Divergência de 1 un',
          },
        ]),
      ],
      isLoading: false,
      isError: false,
    });

    render(<PendingPanel />);

    expect(
      screen.getByRole('link', { name: 'Contagem aberta' }),
    ).toHaveAttribute('href', '/inventario/c1');
    expect(
      screen.getByRole('link', { name: 'Contagem legada' }),
    ).toHaveAttribute('href', '/inventario/c2');
  });

  it('mostra estado vazio quando não há pendências', () => {
    (useDashboardPending as jest.Mock).mockReturnValue({
      data: allEmptyGroups(),
      isLoading: false,
      isError: false,
    });
    render(<PendingPanel />);
    expect(screen.getByText('Nenhuma pendência')).toBeInTheDocument();
    expect(screen.getByTestId('pending-total')).toHaveTextContent(
      '0 pendências',
    );
  });

  it('mostra estado vazio quando a resposta é vazia', () => {
    (useDashboardPending as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
    });
    render(<PendingPanel />);
    expect(screen.getByText('Nenhuma pendência')).toBeInTheDocument();
  });

  it('mostra carregamento e erro', () => {
    (useDashboardPending as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    });
    const { rerender } = render(<PendingPanel />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando pendências...',
    );

    (useDashboardPending as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: { response: { data: { message: 'Falha no servidor' } } },
    });
    rerender(<PendingPanel />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as pendências: Falha no servidor',
    );
  });
});
