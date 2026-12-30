import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DashboardPage from './page';
import { useAuth } from '@/contexts/auth-context';
import {
  useDashboardPending,
  useDashboardProducts,
  useDashboardSummary,
  type DashboardProduct,
  type DashboardSummary,
  type PendingGroup,
} from '@/hooks/use-dashboard';

jest.mock('@/contexts/auth-context', () => ({ useAuth: jest.fn() }));
jest.mock('@/hooks/use-dashboard', () => ({
  ...jest.requireActual('@/hooks/use-dashboard'),
  useDashboardProducts: jest.fn(),
  useDashboardSummary: jest.fn(),
  useDashboardPending: jest.fn(),
}));

jest.mock('./components/roi-bar-chart', () => ({
  __esModule: true,
  default: function RoiBarChartMock({
    products,
  }: {
    products: { name: string }[];
  }) {
    return (
      <div data-testid="roi-chart">
        {products.map((p) => p.name).join(',')}
      </div>
    );
  },
}));
jest.mock('./components/margin-pie-chart', () => ({
  __esModule: true,
  default: function MarginPieChartMock({
    products,
  }: {
    products: { name: string }[];
  }) {
    return (
      <div data-testid="margin-chart">
        {products.map((p) => p.name).join(',')}
      </div>
    );
  },
}));
jest.mock('./components/cost-scatter-chart', () => ({
  __esModule: true,
  default: function CostScatterChartMock({
    products,
  }: {
    products: { name: string }[];
  }) {
    return (
      <div data-testid="cost-chart">
        {products.map((p) => p.name).join(',')}
      </div>
    );
  },
}));

const baseProduct = {
  categoryName: 'Pratos',
  unit: 'UN',
  stock: 5,
  salePrice: 40,
  margin: 20,
  marginPct: 50,
  roi: 100,
  canSell: true,
  canProduce: true,
};

const makeProducts = (): DashboardProduct[] => [
  {
    ...baseProduct,
    id: 'p1',
    name: 'Pizza',
    costPrice: 18,
    averageStockCost: 18,
    theoreticalCost: 20,
    theoreticalSource: 'SHEET',
    classification: 'ALTO',
  },
  {
    ...baseProduct,
    id: 'p2',
    name: 'Água',
    categoryName: 'Bebidas',
    costPrice: 0,
    averageStockCost: 0,
    theoreticalCost: 0,
    theoreticalSource: 'NONE',
    salePrice: 10,
    margin: 0,
    marginPct: 0,
    roi: 0,
    classification: 'SEM_CUSTO',
    canProduce: false,
  },
];

const makeSummary = (
  overrides: Partial<DashboardSummary> = {},
): DashboardSummary => ({
  period: { from: '2026-12-01', to: '2026-12-31' },
  salesNet: 2000,
  cmvTeorico: 500,
  cmvEfetivo: 600,
  grossMarginValue: 1400,
  grossMarginPct: 70,
  consumoApuradoInventario: 1000,
  desvioCmv: -50,
  desvioTeoricoEfetivo: 100,
  pendingCount: 1,
  semCustoCount: 1,
  totalProducts: 2,
  noCostCount: 1,
  avgMarginPct: 50,
  avgRoi: 100,
  highMarginCount: 1,
  mediumMarginCount: 0,
  lowMarginCount: 2,
  mostProfitableProduct: null,
  leastProfitableProduct: null,
  stockAlerts: [],
  ingredientsLowStock: [],
  ...overrides,
});

const makePendingGroups = (): PendingGroup[] => [
  {
    type: 'SEM_CUSTO',
    count: 1,
    items: [
      {
        id: 'p2',
        name: 'Água',
        link: '/products?itemId=p2',
        detail: 'Custo não cadastrado',
      },
    ],
  },
  {
    type: 'PEDIDO_PENDENTE',
    count: 1,
    items: [
      {
        id: 'po1',
        name: 'Pedido #1',
        link: '/pedidos-compra/po1',
        detail: 'Aguardando aprovação',
      },
    ],
  },
];

const mockQueries = (
  overrides?: {
    products?: Record<string, unknown>;
    summary?: Record<string, unknown>;
    pending?: Record<string, unknown>;
  },
) => {
  (useDashboardProducts as jest.Mock).mockReturnValue({
    data: makeProducts(),
    isLoading: false,
    isError: false,
    ...overrides?.products,
  });
  (useDashboardSummary as jest.Mock).mockReturnValue({
    data: makeSummary(),
    isLoading: false,
    isError: false,
    ...overrides?.summary,
  });
  (useDashboardPending as jest.Mock).mockReturnValue({
    data: makePendingGroups(),
    isLoading: false,
    isError: false,
    ...overrides?.pending,
  });
};

const lastSummaryCall = () => {
  const calls = (useDashboardSummary as jest.Mock).mock.calls;
  return calls[calls.length - 1];
};

beforeEach(() => {
  jest.clearAllMocks();
  (useAuth as jest.Mock).mockReturnValue({
    user: { userId: 'u1', restaurantId: 'r1', role: 'ADMIN', name: 'Admin' },
    isInitializing: false,
    isReady: true,
  });
  mockQueries();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('DashboardPage', () => {
  it('mostra os cards do resumo, incluindo valores negativos e desvio teórico-efetivo', () => {
    render(<DashboardPage />);

    expect(screen.getByTestId('kpi-vendas-liquidas')).toHaveTextContent(
      'R$ 2.000,00',
    );
    expect(screen.getByTestId('kpi-cmv-teorico')).toHaveTextContent(
      'R$ 500,00',
    );
    expect(screen.getByTestId('kpi-cmv-efetivo')).toHaveTextContent(
      'R$ 600,00',
    );
    expect(screen.getByTestId('kpi-margem-bruta')).toHaveTextContent(
      'R$ 1.400,00 (70,0%)',
    );
    expect(screen.getByTestId('kpi-consumo-apurado')).toHaveTextContent(
      'R$ 1.000,00',
    );
    expect(screen.getByTestId('kpi-desvio-cmv')).toHaveTextContent(
      '-R$ 50,00',
    );
    expect(screen.getByTestId('kpi-desvio-teorico')).toHaveTextContent(
      'Desvio teórico-efetivo: R$ 100,00',
    );
    expect(screen.getByTestId('kpi-produtos-ativos')).toHaveTextContent('2');
    expect(screen.getByTestId('kpi-margem-media')).toHaveTextContent('50,0%');
    expect(screen.getByTestId('kpi-roi-medio')).toHaveTextContent('100,0%');
    expect(screen.getByTestId('kpi-margem-baixa')).toHaveTextContent('2');
    expect(screen.getByTestId('kpi-sem-custo')).toHaveTextContent(
      '1 item sem custo',
    );
    expect(
      screen.getByText('Custo zero = sem custo cadastrado, fora das médias'),
    ).toBeInTheDocument();
  });

  it('mostra zero corretamente no desvio de CMV', () => {
    mockQueries({
      summary: {
        data: makeSummary({ desvioCmv: 0, desvioTeoricoEfetivo: 0 }),
      },
    });
    render(<DashboardPage />);
    expect(screen.getByTestId('kpi-desvio-cmv')).toHaveTextContent('R$ 0,00');
    expect(screen.getByTestId('kpi-desvio-teorico')).toHaveTextContent(
      'Desvio teórico-efetivo: R$ 0,00',
    );
  });

  it('pluraliza a contagem de itens sem custo', () => {
    mockQueries({ summary: { data: makeSummary({ noCostCount: 2 }) } });
    render(<DashboardPage />);
    expect(screen.getByTestId('kpi-sem-custo')).toHaveTextContent(
      '2 itens sem custo (fora das médias)',
    );
  });

  it('não duplica Margem Baixa (sem valor repetido em badge)', () => {
    render(<DashboardPage />);
    expect(screen.getAllByText('Margem Baixa')).toHaveLength(1);
    const card = screen.getByTestId('kpi-margem-baixa-card');
    expect(within(card).getAllByText('2')).toHaveLength(1);
    expect(within(card).getByText(/ALTO: 1/)).toBeInTheDocument();
  });

  it('item custo zero fica em Sem custo, fora de ALTO/100%, contagem e explicação', () => {
    render(<DashboardPage />);

    expect(
      screen.getAllByText('Custo zero = sem custo cadastrado, fora das médias')
        .length,
    ).toBeGreaterThan(0);
    expect(screen.getByTestId('kpi-sem-custo')).toHaveTextContent(
      '1 item sem custo',
    );

    const waterCell = screen.getByRole('cell', { name: 'Água' });
    const waterRow = waterCell.closest('tr') as HTMLElement;
    expect(within(waterRow).getByText('Sem custo')).toBeInTheDocument();
    expect(within(waterRow).queryByText(/100%/)).not.toBeInTheDocument();
    expect(within(waterRow).queryByText('ALTO')).not.toBeInTheDocument();
    expect(within(waterRow).getAllByText('—').length).toBeGreaterThanOrEqual(3);

    const pizzaCell = screen.getByRole('cell', { name: 'Pizza' });
    const pizzaRow = pizzaCell.closest('tr') as HTMLElement;
    expect(within(pizzaRow).getByText('ALTO')).toBeInTheDocument();
    expect(within(pizzaRow).getByText('50,0%')).toBeInTheDocument();

    expect(screen.getByTestId('roi-chart')).toHaveTextContent('Pizza');
    expect(screen.getByTestId('roi-chart')).not.toHaveTextContent('Água');
    expect(screen.getByTestId('margin-chart')).toHaveTextContent('Pizza');
    expect(screen.getByTestId('margin-chart')).not.toHaveTextContent('Água');
    expect(screen.getByTestId('cost-chart')).toHaveTextContent('Pizza');
    expect(screen.getByTestId('cost-chart')).not.toHaveTextContent('Água');
  });

  it('mesmo se o backend enviar 100% para SEM_CUSTO, a linha não exibe 100%/ALTO', () => {
    const products = makeProducts().map((product) =>
      product.id === 'p2'
        ? { ...product, margin: 40, marginPct: 100, roi: 100 }
        : product,
    );
    mockQueries({ products: { data: products } });
    render(<DashboardPage />);

    const waterRow = screen
      .getByRole('cell', { name: 'Água' })
      .closest('tr') as HTMLElement;
    expect(within(waterRow).queryByText(/100%/)).not.toBeInTheDocument();
    expect(within(waterRow).queryByText('ALTO')).not.toBeInTheDocument();
    expect(within(waterRow).getByText('Sem custo')).toBeInTheDocument();
  });

  it('filtra produtos pela classificação Sem custo', async () => {
    const user = userEvent.setup();
    render(<DashboardPage />);
    await user.click(screen.getByRole('button', { name: 'Sem custo' }));
    expect(screen.getByRole('cell', { name: 'Água' })).toBeInTheDocument();
    expect(
      screen.queryByRole('cell', { name: 'Pizza' }),
    ).not.toBeInTheDocument();
  });

  it('oculta gráficos quando não há produtos com custo', () => {
    const products = makeProducts().filter(
      (product) => product.classification === 'SEM_CUSTO',
    );
    mockQueries({ products: { data: products } });
    render(<DashboardPage />);
    expect(screen.queryByTestId('roi-chart')).not.toBeInTheDocument();
    expect(screen.queryByTestId('margin-chart')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cost-chart')).not.toBeInTheDocument();
  });

  it('alerta de estoque baixo ignora itens com minStock = 0 mesmo se vierem do backend', () => {
    mockQueries({
      summary: {
        data: makeSummary({
          stockAlerts: [
            { id: 'a1', name: 'Arroz', unit: 'kg', stock: 0, minStock: 5 },
            { id: 'a2', name: 'Sal', unit: 'kg', stock: 0, minStock: 0 },
          ],
        }),
      },
    });
    render(<DashboardPage />);

    expect(screen.getByText('Arroz')).toBeInTheDocument();
    expect(screen.getByText(/0 \/ mínimo 5 kg/)).toBeInTheDocument();
    expect(screen.queryByText('Sal')).not.toBeInTheDocument();
    expect(screen.queryByText(/0 \/ 0/)).not.toBeInTheDocument();
  });

  it('painel de pendências lista grupos, contadores, detalhes e links no dashboard', () => {
    render(<DashboardPage />);

    const panel = screen.getByTestId('pending-panel');
    expect(within(panel).getByText('Pendências')).toBeInTheDocument();
    expect(within(panel).getByTestId('pending-total')).toHaveTextContent(
      '2 pendências',
    );
    expect(
      within(panel).getByRole('link', { name: 'Água' }),
    ).toHaveAttribute('href', '/products?itemId=p2');
    expect(within(panel).getByText('Custo não cadastrado')).toBeInTheDocument();
    expect(
      within(panel).getByRole('link', { name: 'Pedido #1' }),
    ).toHaveAttribute('href', '/pedidos-compra/po1');
    expect(within(panel).getByText('Aguardando aprovação')).toBeInTheDocument();
  });

  it('troca de período envia from/to ao summary e suprime intervalo invertido', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 29, 12, 0, 0));
    render(<DashboardPage />);

    expect(lastSummaryCall()[0]).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(lastSummaryCall()[1]).toEqual({ enabled: true });

    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(lastSummaryCall()[0]).toEqual({
      from: '2026-12-29',
      to: '2026-12-29',
    });
    expect(lastSummaryCall()[1]).toEqual({ enabled: true });
    expect(screen.getByTestId('dashboard-range-label')).toHaveTextContent(
      '29/12/2026 a 29/12/2026',
    );

    fireEvent.click(screen.getByRole('button', { name: '7 dias' }));
    expect(lastSummaryCall()[0]).toEqual({
      from: '2026-12-23',
      to: '2026-12-29',
    });
    expect(screen.getByTestId('dashboard-range-label')).toHaveTextContent(
      '23/12/2026 a 29/12/2026',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mês corrente' }));
    expect(lastSummaryCall()[0]).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Intervalo personalizado' }),
    );
    fireEvent.change(screen.getByLabelText('De'), {
      target: { value: '2026-11-05' },
    });
    fireEvent.change(screen.getByLabelText('Até'), {
      target: { value: '2026-11-20' },
    });
    expect(lastSummaryCall()[0]).toEqual({
      from: '2026-11-05',
      to: '2026-11-20',
    });
    expect(lastSummaryCall()[1]).toEqual({ enabled: true });

    fireEvent.change(screen.getByLabelText('De'), {
      target: { value: '2026-12-25' },
    });
    expect(lastSummaryCall()[0]).toEqual({
      from: '2026-12-25',
      to: '2026-11-20',
    });
    expect(lastSummaryCall()[1]).toEqual({ enabled: false });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'A data inicial deve ser anterior ou igual à data final.',
    );
  });

  it('mostra estados de carregamento de resumo e produtos', () => {
    mockQueries({
      summary: { data: undefined, isLoading: true },
      products: { data: undefined, isLoading: true },
    });
    render(<DashboardPage />);
    expect(screen.getByText('Carregando resumo...')).toBeInTheDocument();
    expect(screen.getByText('Carregando produtos...')).toBeInTheDocument();
  });

  it('mostra erros de resumo e produtos', () => {
    mockQueries({
      summary: { data: undefined, isError: true },
      products: { data: undefined, isError: true },
    });
    render(<DashboardPage />);
    expect(
      screen.getByText('Não foi possível carregar o resumo do dashboard.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Não foi possível carregar os produtos.'),
    ).toBeInTheDocument();
  });

  it('trata campos ausentes do summary sem renderizar NaN/undefined', () => {
    mockQueries({
      summary: {
        data: {
          totalProducts: 0,
          avgMarginPct: 0,
          avgRoi: 0,
          lowMarginCount: 0,
          stockAlerts: [],
        },
      },
    });
    render(<DashboardPage />);
    expect(screen.getByTestId('kpi-vendas-liquidas')).toHaveTextContent('—');
    expect(screen.getByTestId('kpi-desvio-cmv')).toHaveTextContent('—');
    expect(screen.getByTestId('kpi-sem-custo')).toHaveTextContent(
      '0 itens sem custo',
    );
    expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
  });

  it('restringe acesso a ADMIN/CHEF e não busca dados para outros papéis', () => {
    for (const role of ['COOK', 'CASHIER']) {
      jest.clearAllMocks();
      (useAuth as jest.Mock).mockReturnValue({
        user: { userId: 'u3', restaurantId: 'r1', role, name: role },
        isInitializing: false,
        isReady: true,
      });
      const { unmount } = render(<DashboardPage />);
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Acesso restrito ao Dashboard.',
      );
      expect(useDashboardProducts).not.toHaveBeenCalled();
      expect(useDashboardSummary).not.toHaveBeenCalled();
      expect(useDashboardPending).not.toHaveBeenCalled();
      unmount();
    }
  });

  it('mostra carregamento durante inicialização da autenticação sem consultar', () => {
    jest.clearAllMocks();
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isInitializing: true,
      isReady: false,
    });
    render(<DashboardPage />);
    expect(screen.getByText('Carregando...')).toBeInTheDocument();
    expect(useDashboardProducts).not.toHaveBeenCalled();
    expect(useDashboardSummary).not.toHaveBeenCalled();
    expect(useDashboardPending).not.toHaveBeenCalled();
  });

  it('permite CHEF visualizar o dashboard', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { userId: 'u2', restaurantId: 'r1', role: 'CHEF', name: 'Chef' },
      isInitializing: false,
      isReady: true,
    });
    render(<DashboardPage />);
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(useDashboardSummary).toHaveBeenCalled();
  });
});
