import { render, screen, fireEvent } from '@testing-library/react';
import FichasPage from './page';
import { useTechnicalSheets, useDeactivateTechnicalSheet } from '@/hooks/use-technical-sheets';
import { useRouter } from 'next/navigation';

jest.mock('@/hooks/use-technical-sheets');
jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));

const mockPush = jest.fn();
const mockDeactivate = jest.fn();

const sheets = [
  {
    id: 's1', code: 'PROT-001', name: 'Peito de frango desfiado', sector: 'Cozinha quente', isActive: true,
    latestRevision: { id: 'r1', revisionNumber: 1, status: 'APPROVED', supersededAt: null, approvedAt: '2026-12-12T15:00:00.000Z' },
  },
  { id: 's2', code: 'MOLHO-001', name: 'Molho de tomate', sector: null, isActive: false, latestRevision: null },
];

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  (useTechnicalSheets as jest.Mock).mockReturnValue({ data: sheets, isLoading: false });
  (useDeactivateTechnicalSheet as jest.Mock).mockReturnValue({ mutate: mockDeactivate });
});

describe('FichasPage', () => {
  it('lista código, nome, setor, revisão, status e data de aprovação', () => {
    render(<FichasPage />);
    expect(screen.getByText('PROT-001')).toBeInTheDocument();
    expect(screen.getByText('Cozinha quente')).toBeInTheDocument();
    expect(screen.getByText('v1')).toBeInTheDocument();
    expect(screen.getByText('Aprovada')).toBeInTheDocument();
    expect(screen.getByText('12/12/2026')).toBeInTheDocument();
    expect(screen.getByText('Sem revisão')).toBeInTheDocument();
  });

  it('filtra por nome ou código', () => {
    render(<FichasPage />);
    fireEvent.change(screen.getByPlaceholderText('Buscar por nome ou código'), {
      target: { value: 'molho' },
    });
    expect(screen.queryByText('PROT-001')).not.toBeInTheDocument();
    expect(screen.getByText('MOLHO-001')).toBeInTheDocument();
  });

  it('navega para o detalhe ao abrir e para a cópia ao duplicar', () => {
    render(<FichasPage />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Abrir' })[0]);
    expect(mockPush).toHaveBeenCalledWith('/fichas/s1');
    fireEvent.click(screen.getAllByRole('button', { name: 'Duplicar' })[0]);
    expect(mockPush).toHaveBeenCalledWith('/fichas/nova?copiar=s1');
  });

  it('pede confirmação antes de desativar', () => {
    render(<FichasPage />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Desativar' })[0]);
    expect(screen.getByText('Desativar ficha?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(mockDeactivate).toHaveBeenCalledWith('s1', expect.any(Object));
  });

  it('mantém o diálogo aberto e mostra o erro quando a desativação falha', () => {
    mockDeactivate.mockImplementationOnce(
      (_id: string, options?: { onError?: (error: unknown) => void }) => {
        options?.onError?.({
          response: { data: { message: 'Não foi possível desativar' } },
        });
      },
    );
    render(<FichasPage />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Desativar' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível desativar',
    );
    expect(screen.getByText('Desativar ficha?')).toBeInTheDocument();
  });

  it('inclui inativas quando o filtro é desligado', () => {
    render(<FichasPage />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mostrar inativas' }));
    expect((useTechnicalSheets as jest.Mock).mock.calls.at(-1)?.[0]).toEqual({ isActive: undefined });
  });
});
