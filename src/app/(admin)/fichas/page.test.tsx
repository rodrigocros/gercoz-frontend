import { render, screen, fireEvent } from '@testing-library/react';
import FichasPage from './page';
import {
  useTechnicalSheets,
  useDeactivateTechnicalSheet,
  useTechnicalSheetDetails,
} from '@/hooks/use-technical-sheets';
import { useRouter, useSearchParams } from 'next/navigation';

jest.mock('@/hooks/use-technical-sheets');
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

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
  (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(''));
  (useTechnicalSheets as jest.Mock).mockReturnValue({ data: sheets, isLoading: false });
  (useDeactivateTechnicalSheet as jest.Mock).mockReturnValue({ mutate: mockDeactivate });
  (useTechnicalSheetDetails as jest.Mock).mockReturnValue([]);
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

  it('filtra fichas pelo itemId da query string', () => {
    (useSearchParams as jest.Mock).mockReturnValue(
      new URLSearchParams('itemId=item-frango'),
    );
    (useTechnicalSheetDetails as jest.Mock).mockReturnValue([
      {
        isLoading: false,
        data: {
          id: 's1',
          revisions: [
            { id: 'r1', items: [], outputs: [{ itemId: 'item-outro' }] },
          ],
        },
      },
      {
        isLoading: false,
        data: {
          id: 's2',
          revisions: [
            {
              id: 'r2',
              items: [{ itemId: 'item-frango' }],
              outputs: [],
            },
          ],
        },
      },
    ]);

    render(<FichasPage />);

    expect(useTechnicalSheetDetails).toHaveBeenCalledWith(['s1', 's2']);
    expect(screen.getByText('MOLHO-001')).toBeInTheDocument();
    expect(screen.queryByText('PROT-001')).not.toBeInTheDocument();
    expect(
      screen.getByText(/vinculadas ao item selecionado/),
    ).toBeInTheDocument();
  });

  it('mostra estado vazio sensato para item desconhecido e permite limpar filtro', () => {
    (useSearchParams as jest.Mock).mockReturnValue(
      new URLSearchParams('itemId=item-inexistente'),
    );
    (useTechnicalSheetDetails as jest.Mock).mockReturnValue([
      { isLoading: false, data: { id: 's1', revisions: [] } },
      { isLoading: false, data: { id: 's2', revisions: [] } },
    ]);

    render(<FichasPage />);

    expect(
      screen.getByText('Nenhuma ficha técnica encontrada para este item.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtro' }));
    expect(mockPush).toHaveBeenCalledWith('/fichas');
  });
});
