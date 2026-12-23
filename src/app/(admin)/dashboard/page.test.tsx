import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import DashboardPage from './page';
import {
  useDashboardProducts,
  useDashboardSummary,
} from '@/hooks/use-dashboard';

jest.mock('@/hooks/use-dashboard', () => ({
  useDashboardProducts: jest.fn(),
  useDashboardSummary: jest.fn(),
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

const base = {
  categoryName: 'Pratos',
  salePrice: 40,
  margin: 20,
  marginPct: 50,
  roi: 100,
};

beforeEach(() => {
  (useDashboardProducts as jest.Mock).mockReturnValue({
    data: [
      { ...base, id: 'p1', name: 'Pizza', costPrice: 20, classification: 'ALTO' },
      {
        ...base,
        id: 'p2',
        name: 'Água',
        costPrice: 0,
        margin: 40,
        marginPct: 100,
        roi: 0,
        classification: 'SEM_CUSTO',
      },
    ],
    isLoading: false,
  });
  (useDashboardSummary as jest.Mock).mockReturnValue({
    data: {
      totalProducts: 2,
      noCostCount: 1,
      avgMarginPct: 50,
      avgRoi: 100,
      lowMarginCount: 0,
      stockAlerts: [],
    },
  });
});

describe('DashboardPage', () => {
  it('mostra classificação Sem custo e a exclui dos gráficos', () => {
    render(<DashboardPage />);

    expect(screen.getAllByText('Sem custo').length).toBeGreaterThan(0);
    expect(
      screen.getByText(/1 sem custo \(fora das médias\)/),
    ).toBeInTheDocument();
    expect(screen.getByTestId('roi-chart')).toHaveTextContent('Pizza');
    expect(screen.getByTestId('roi-chart')).not.toHaveTextContent('Água');
    expect(screen.getByTestId('margin-chart')).toHaveTextContent('Pizza');
    expect(screen.getByTestId('cost-chart')).toHaveTextContent('Pizza');
  });

  it('filtra produtos pela classificação Sem custo', async () => {
    const user = userEvent.setup();
    render(<DashboardPage />);
    await user.click(
      screen.getByRole('button', { name: 'Sem custo' }),
    );
    expect(screen.getByRole('cell', { name: 'Água' })).toBeInTheDocument();
    expect(
      screen.queryByRole('cell', { name: 'Pizza' }),
    ).not.toBeInTheDocument();
  });
});
