import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import PurchaseHistory from './purchase-history';
import type { Purchase } from '@/hooks/use-purchases';

jest.mock('recharts', () => {
  const actual = jest.requireActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactElement }) =>
      React.cloneElement(children, { width: 600, height: 300 }),
  };
});

describe('PurchaseHistory', () => {
  const purchases: Purchase[] = [
    {
      id: 'p1',
      ingredientId: 'ing-1',
      supplierId: 'sup-a',
      supplier: { id: 'sup-a', name: 'Fornecedor A' },
      quantity: 10,
      unit: 'KG',
      unitPrice: 5,
      totalValue: 50,
      purchasedAt: '2024-01-15T12:00:00.000Z',
      source: 'MANUAL',
      notes: null,
      createdAt: '2024-01-15T12:00:00.000Z',
    },
    {
      id: 'p2',
      ingredientId: 'ing-1',
      supplierId: 'sup-b',
      supplier: { id: 'sup-b', name: 'Fornecedor B' },
      quantity: 20,
      unit: 'KG',
      unitPrice: 3,
      totalValue: 60,
      purchasedAt: '2024-02-15T12:00:00.000Z',
      source: 'MANUAL',
      notes: 'Entrega rápida',
      createdAt: '2024-02-15T12:00:00.000Z',
    },
  ];

  it('mostra totais, fornecedores e estorna chamando onDelete com o id', () => {
    const onDelete = jest.fn();
    render(<PurchaseHistory purchases={purchases} unit="KG" onDelete={onDelete} />);

    expect(screen.getByText('Total gasto')).toBeInTheDocument();
    expect(screen.getByText('Nº de compras')).toBeInTheDocument();
    expect(screen.getByText('Ticket médio')).toBeInTheDocument();

    expect(screen.getByText('R$ 110.00')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('R$ 55.00')).toBeInTheDocument();

    expect(screen.getAllByText('Fornecedor A').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Fornecedor B').length).toBeGreaterThan(0);

    const buttons = screen.getAllByRole('button', { name: 'Estornar' });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[0]);
    expect(onDelete).toHaveBeenCalledWith('p2');
  });

  it('mostra o estado vazio quando não há compras', () => {
    render(<PurchaseHistory purchases={[]} unit="KG" onDelete={jest.fn()} />);

    expect(screen.getByText('Nenhuma compra registrada.')).toBeInTheDocument();
  });
});
