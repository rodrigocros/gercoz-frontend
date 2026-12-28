import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import ModulosPage from './page';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';

jest.mock('@/contexts/auth-context');
jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));

const mockLogout = jest.fn();
const mockPush = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
});

function renderWithRole(role: string, name = 'Teste') {
  (useAuth as jest.Mock).mockReturnValue({
    user: { userId: '1', restaurantId: 'r1', role, name },
    logout: mockLogout,
  });
  return render(<ModulosPage />);
}

describe('ModulosPage', () => {
  it('renders nothing when user is null', () => {
    (useAuth as jest.Mock).mockReturnValue({ user: null, logout: mockLogout });
    const { container } = render(<ModulosPage />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows user name and role badge in header', () => {
    renderWithRole('ADMIN', 'João Silva');
    expect(screen.getByText('João Silva')).toBeInTheDocument();
    expect(screen.getByText('Admin')).toBeInTheDocument();
  });

  it('shows correct modules for ADMIN', () => {
    renderWithRole('ADMIN');
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Produtos')).toBeInTheDocument();
    expect(screen.getByText('Insumos')).toBeInTheDocument();
    expect(screen.getByText('Fornecedor')).toBeInTheDocument();
  });

  it('shows correct modules for CASHIER', () => {
    renderWithRole('CASHIER');
    expect(screen.getByText('PDV')).toBeInTheDocument();
    expect(screen.getByText('Pedidos')).toBeInTheDocument();
    expect(screen.getByText('Cardápio')).toBeInTheDocument();
    expect(screen.queryByText('Fornecedor')).not.toBeInTheDocument();
  });

  it('shows correct modules for COOK', () => {
    renderWithRole('COOK');
    expect(screen.getByText('KDS')).toBeInTheDocument();
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
  });

  it('navigates to module route when card is clicked', () => {
    renderWithRole('ADMIN');
    fireEvent.click(screen.getByText('Dashboard'));
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
  });

  it('calls logout and redirects to /auth when Sair is clicked', () => {
    renderWithRole('ADMIN');
    fireEvent.click(screen.getByRole('button', { name: /sair/i }));
    expect(mockLogout).toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith('/auth');
  });

  it('mostra o card Fichas Técnicas para ADMIN e navega para /fichas', () => {
    renderWithRole('ADMIN');
    expect(screen.getByText('Fichas Técnicas')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Fichas Técnicas'));
    expect(mockPush).toHaveBeenCalledWith('/fichas');
  });

  it('mostra o card Fichas Técnicas e o rótulo Chef para CHEF', () => {
    renderWithRole('CHEF');
    expect(screen.getByText('Chef')).toBeInTheDocument();
    expect(screen.getByText('Fichas Técnicas')).toBeInTheDocument();
    expect(screen.queryByText('Fornecedor')).not.toBeInTheDocument();
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
  });

  it('não mostra Fichas Técnicas para COOK nem CASHIER', () => {
    renderWithRole('COOK');
    expect(screen.queryByText('Fichas Técnicas')).not.toBeInTheDocument();
  });

  it('mostra o card Rendimento para ADMIN e navega para /rendimento', () => {
    renderWithRole('ADMIN');
    expect(screen.getByText('Rendimento')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Rendimento'));
    expect(mockPush).toHaveBeenCalledWith('/rendimento');
  });

  it('mostra o card Rendimento para CHEF', () => {
    renderWithRole('CHEF');
    expect(screen.getByText('Rendimento')).toBeInTheDocument();
  });

  it('não mostra Rendimento para COOK nem CASHIER', () => {
    renderWithRole('COOK');
    expect(screen.queryByText('Rendimento')).not.toBeInTheDocument();

    renderWithRole('CASHIER');
    expect(screen.queryByText('Rendimento')).not.toBeInTheDocument();
  });

  it('mostra o card Produção para ADMIN e navega para /producao', () => {
    renderWithRole('ADMIN');
    expect(screen.getByText('Produção')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Produção'));
    expect(mockPush).toHaveBeenCalledWith('/producao');
  });

  it('mostra o card Produção para CHEF', () => {
    renderWithRole('CHEF');
    expect(screen.getByText('Produção')).toBeInTheDocument();
  });

  it('não mostra Produção para COOK nem CASHIER', () => {
    renderWithRole('COOK');
    expect(screen.queryByText('Produção')).not.toBeInTheDocument();
    cleanup();
    renderWithRole('CASHIER');
    expect(screen.queryByText('Produção')).not.toBeInTheDocument();
  });

  it('mostra Desvios para ADMIN e navega para /desvios', () => {
    renderWithRole('ADMIN');
    expect(screen.getByText('Desvios')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Desvios'));
    expect(mockPush).toHaveBeenCalledWith('/desvios');
  });

  it('mostra Desvios para CHEF', () => {
    renderWithRole('CHEF');
    expect(screen.getByText('Desvios')).toBeInTheDocument();
  });

  it('não mostra Desvios para COOK nem CASHIER', () => {
    renderWithRole('COOK');
    expect(screen.queryByText('Desvios')).not.toBeInTheDocument();
    cleanup();
    renderWithRole('CASHIER');
    expect(screen.queryByText('Desvios')).not.toBeInTheDocument();
  });
});


describe('ModulosPage — Pedidos de compra', () => {
  it('mostra Pedidos de compra para ADMIN e navega', () => {
    renderWithRole('ADMIN');
    expect(screen.getByText('Pedidos de compra')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Pedidos de compra'));
    expect(mockPush).toHaveBeenCalledWith('/pedidos-compra');
  });

  it('mostra Pedidos de compra para CHEF e COOK', () => {
    renderWithRole('CHEF');
    expect(screen.getByText('Pedidos de compra')).toBeInTheDocument();
    cleanup();
    renderWithRole('COOK');
    expect(screen.getByText('Pedidos de compra')).toBeInTheDocument();
  });

  it('não mostra Pedidos de compra para CASHIER', () => {
    renderWithRole('CASHIER');
    expect(screen.queryByText('Pedidos de compra')).not.toBeInTheDocument();
  });
});
