import React from 'react';
import { render, screen } from '@testing-library/react';
import PriceHistoryChart from './price-history-chart';

jest.mock('recharts', () => {
  const actual = jest.requireActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactElement }) =>
      React.cloneElement(children, { width: 600, height: 300 }),
  };
});

describe('PriceHistoryChart', () => {
  const history = [
    {
      price: 10,
      changedAt: '2024-01-15T12:00:00.000Z',
      supplier: { name: 'Fornecedor A' },
    },
    {
      price: 20,
      changedAt: '2024-02-15T12:00:00.000Z',
      supplier: { name: 'Fornecedor B' },
    },
  ];

  it('renderiza os fornecedores na legenda', () => {
    render(<PriceHistoryChart history={history} ingredientName="Farinha" />);

    const legend = document.querySelector('.recharts-legend-wrapper');
    expect(legend).not.toBeNull();
    expect(legend).toHaveTextContent('Fornecedor A');
    expect(legend).toHaveTextContent('Fornecedor B');
  });

  it('renderiza a tabela compacta com data, preço e fornecedor', () => {
    render(<PriceHistoryChart history={history} ingredientName="Farinha" />);

    expect(screen.getByText('Data')).toBeInTheDocument();
    expect(screen.getByText('Preço')).toBeInTheDocument();
    expect(screen.getByText('Fornecedor')).toBeInTheDocument();
    expect(screen.getAllByText('Fornecedor A').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Fornecedor B').length).toBeGreaterThan(0);
  });

  it('mostra o estado vazio quando não há dados no período', () => {
    render(<PriceHistoryChart history={[]} ingredientName="Farinha" />);

    expect(
      screen.getByText('Sem histórico de preço no período.'),
    ).toBeInTheDocument();
  });

  it('usa "Sem fornecedor" quando o fornecedor está ausente', () => {
    render(
      <PriceHistoryChart
        history={[{ price: 5, changedAt: '2024-01-15T12:00:00.000Z', supplier: null }]}
        ingredientName="Farinha"
      />,
    );

    expect(screen.getAllByText('Sem fornecedor').length).toBeGreaterThan(0);
  });
});
