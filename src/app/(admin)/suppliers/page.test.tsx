import * as React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SuppliersPage from './page';
import { useSuppliers, useDeleteSupplier } from '@/hooks/use-suppliers';

jest.mock('@/hooks/use-suppliers', () => ({
  useSuppliers: jest.fn(),
  useDeleteSupplier: jest.fn(),
}));

jest.mock('./components/supplier-form', () => ({
  __esModule: true,
  default: () =>
    React.createElement('div', { 'data-testid': 'supplier-form' }),
}));

const mockMutate = jest.fn();

const suppliers = [
  {
    id: '1',
    name: 'Fornecedor A',
    contactName: 'Ana Souza',
    phone: '(11) 99999-0000',
    city: 'Campinas',
    state: 'SP',
    isActive: true,
    country: 'Brasil',
  },
  {
    id: '2',
    name: 'Fornecedor B',
    isActive: false,
    country: 'Brasil',
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  (useSuppliers as jest.Mock).mockReturnValue({
    data: suppliers,
    isLoading: false,
  });
  (useDeleteSupplier as jest.Mock).mockReturnValue({ mutate: mockMutate });
});

describe('SuppliersPage', () => {
  it('renderiza colunas e linhas com nome, contato, telefone, cidade/UF e status', () => {
    render(<SuppliersPage />);

    expect(screen.getByText('Nome')).toBeInTheDocument();
    expect(screen.getByText('Contato')).toBeInTheDocument();
    expect(screen.getByText('Telefone')).toBeInTheDocument();
    expect(screen.getByText('Cidade/UF')).toBeInTheDocument();
    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(screen.getByText('Ações')).toBeInTheDocument();

    expect(screen.getByText('Fornecedor A')).toBeInTheDocument();
    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByText('(11) 99999-0000')).toBeInTheDocument();
    expect(screen.getByText('Campinas/SP')).toBeInTheDocument();
    expect(screen.getByText('Ativo')).toBeInTheDocument();

    expect(screen.getByText('Fornecedor B')).toBeInTheDocument();
    expect(screen.getByText('—/—')).toBeInTheDocument();
    expect(screen.getByText('Inativo')).toBeInTheDocument();
  });

  it('filtra por nome ao digitar na busca', () => {
    render(<SuppliersPage />);

    fireEvent.change(screen.getByPlaceholderText('Buscar...'), {
      target: { value: 'Fornecedor B' },
    });

    expect(screen.getByText('Fornecedor B')).toBeInTheDocument();
    expect(screen.queryByText('Fornecedor A')).not.toBeInTheDocument();
  });

  it('abre o modal ao clicar em Novo Fornecedor', () => {
    render(<SuppliersPage />);

    expect(screen.queryByTestId('supplier-form')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /novo fornecedor/i }));

    expect(screen.getByTestId('supplier-form')).toBeInTheDocument();
  });

  it('chama a mutação de exclusão ao clicar em Desativar', () => {
    render(<SuppliersPage />);

    fireEvent.click(screen.getAllByRole('button', { name: /desativar/i })[0]);

    expect(mockMutate).toHaveBeenCalledWith('1');
  });


  it('destaca fornecedores de teste com o selo TESTE', () => {
    (useSuppliers as jest.Mock).mockReturnValue({
      data: [
        { ...suppliers[0], id: '3', name: 'TESTE Fornecedor' },
      ],
      isLoading: false,
    });
    render(<SuppliersPage />);
    expect(screen.getByText('TESTE Fornecedor')).toBeInTheDocument();
    expect(screen.getByText('TESTE')).toBeInTheDocument();
  });
});


describe('SuppliersPage — homologação', () => {
  it('mostra selo de homologação por fornecedor', () => {
    (useSuppliers as jest.Mock).mockReturnValue({
      data: [
        { ...suppliers[0], id: '1', name: 'Homologado Ltda', homologationStatus: 'APPROVED' },
        { ...suppliers[0], id: '2', name: 'Pendente Ltda', homologationStatus: 'PENDING' },
        { ...suppliers[0], id: '3', name: 'Bloqueado Ltda', homologationStatus: 'BLOCKED' },
      ],
      isLoading: false,
    });
    render(<SuppliersPage />);

    expect(screen.getByText('Homologação')).toBeInTheDocument();
    expect(screen.getByText('Homologado')).toBeInTheDocument();
    expect(screen.getByText('Em análise')).toBeInTheDocument();
    expect(screen.getByText('Bloqueado')).toBeInTheDocument();
  });

  it('filtra por homologação repassando o status para useSuppliers', async () => {
    const user = userEvent.setup();
    render(<SuppliersPage />);

    await user.click(
      screen.getByRole('combobox', { name: 'Filtrar por homologação' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Homologado' }));

    expect(useSuppliers).toHaveBeenLastCalledWith(
      expect.objectContaining({ homologationStatus: 'APPROVED' }),
    );
  });

  it('volta a listar todos ao escolher Todas no filtro', async () => {
    const user = userEvent.setup();
    render(<SuppliersPage />);

    await user.click(
      screen.getByRole('combobox', { name: 'Filtrar por homologação' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Bloqueado' }));
    expect(useSuppliers).toHaveBeenLastCalledWith(
      expect.objectContaining({ homologationStatus: 'BLOCKED' }),
    );

    await user.click(
      screen.getByRole('combobox', { name: 'Filtrar por homologação' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Todas' }));
    const lastCall = (useSuppliers as jest.Mock).mock.calls.at(-1)?.[0];
    expect(lastCall?.homologationStatus).toBeUndefined();
  });
});
