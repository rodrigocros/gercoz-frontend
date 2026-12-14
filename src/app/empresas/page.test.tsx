import { render, screen } from '@testing-library/react';
import EmpresasPage from './page';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';

jest.mock('@/contexts/auth-context');
jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: jest.fn() });
});

it('mostra o rótulo Chef para a empresa com papel CHEF', () => {
  (useAuth as jest.Mock).mockReturnValue({
    user: { name: 'Maria', role: 'CHEF' },
    empresas: [{ id: 'r1', nome: 'Portela', role: 'CHEF' }],
    selectEmpresa: jest.fn(),
    logout: jest.fn(),
  });

  render(<EmpresasPage />);
  expect(screen.getByText('Portela')).toBeInTheDocument();
  expect(screen.getByText('Chef')).toBeInTheDocument();
  expect(screen.queryByText('CHEF')).not.toBeInTheDocument();
});
