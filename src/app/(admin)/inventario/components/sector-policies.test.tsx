import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import SectorPolicies from './sector-policies';
import {
  useSectorPolicies,
  useUpsertSectorPolicy,
} from '@/hooks/use-inventory';

jest.mock('@/hooks/use-inventory', () => ({
  useSectorPolicies: jest.fn(),
  useUpsertSectorPolicy: jest.fn(),
}));

const mockUpsert = jest.fn();

const policies = [
  { id: 'p1', sector: 'Câmara fria', frequency: 'WEEKLY' },
  { id: 'p2', sector: 'Estoque seco', frequency: 'MONTHLY' },
];

beforeEach(() => {
  jest.clearAllMocks();
  mockUpsert.mockResolvedValue({
    id: 'p3',
    sector: 'Câmara fria',
    frequency: 'DAILY',
  });
  (useSectorPolicies as jest.Mock).mockReturnValue({
    data: policies,
    isLoading: false,
  });
  (useUpsertSectorPolicy as jest.Mock).mockReturnValue({
    mutateAsync: mockUpsert,
    isPending: false,
  });
});

describe('SectorPolicies', () => {
  it('lista as políticas atuais com setor e frequência', () => {
    render(<SectorPolicies />);
    expect(screen.getByText('Câmara fria')).toBeInTheDocument();
    expect(screen.getByText('Semanal')).toBeInTheDocument();
    expect(screen.getByText('Estoque seco')).toBeInTheDocument();
    expect(screen.getAllByText('Mensal').length).toBeGreaterThanOrEqual(1);
  });

  it('exige setor preenchido antes de salvar', async () => {
    const user = userEvent.setup();
    render(<SectorPolicies />);
    await user.type(screen.getByLabelText('Setor'), '   ');
    await user.click(screen.getByRole('button', { name: 'Salvar política' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Informe o setor',
    );
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('salva setor e frequência via hook', async () => {
    const user = userEvent.setup();
    render(<SectorPolicies />);

    await user.type(screen.getByLabelText('Setor'), '  Geladeira  ');
    await user.click(screen.getByRole('combobox', { name: 'Frequência' }));
    await user.click(await screen.findByRole('option', { name: 'Diário' }));
    await user.click(screen.getByRole('button', { name: 'Salvar política' }));

    await waitFor(() =>
      expect(mockUpsert).toHaveBeenCalledWith({
        sector: 'Geladeira',
        frequency: 'DAILY',
      }),
    );
    expect(screen.getByLabelText('Setor')).toHaveValue('');
  });

  it('exibe erro do backend ao salvar', async () => {
    const user = userEvent.setup();
    mockUpsert.mockRejectedValueOnce({
      response: { status: 400, data: { message: 'Frequência de inventário inválida' } },
    });
    render(<SectorPolicies />);

    await user.type(screen.getByLabelText('Setor'), 'Geladeira');
    await user.click(screen.getByRole('button', { name: 'Salvar política' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Frequência de inventário inválida',
    );
  });

  it('carrega política existente ao editar', async () => {
    const user = userEvent.setup();
    render(<SectorPolicies />);
    await user.click(
      screen.getByRole('button', { name: 'Editar política de Câmara fria' }),
    );
    expect(screen.getByLabelText('Setor')).toHaveValue('Câmara fria');
    expect(screen.getByRole('combobox', { name: 'Frequência' })).toHaveTextContent(
      'Semanal',
    );
  });

  it('oculta estado vazio quando as políticas falham ao carregar', () => {
    (useSectorPolicies as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      isError: true,
      error: { response: { status: 500, data: { message: 'Erro ao carregar' } } },
    });
    render(<SectorPolicies />);
    expect(screen.getByRole('alert')).toHaveTextContent('Erro ao carregar');
    expect(
      screen.queryByText('Nenhuma política de setor cadastrada.'),
    ).not.toBeInTheDocument();
  });

  it('limpa o sucesso ao editar setor ou alterar frequência', async () => {
    const user = userEvent.setup();
    render(<SectorPolicies />);

    await user.type(screen.getByLabelText('Setor'), 'Geladeira');
    await user.click(screen.getByRole('button', { name: 'Salvar política' }));
    expect(await screen.findByText('Política salva')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Editar política de Câmara fria' }),
    );
    expect(screen.queryByText('Política salva')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Salvar política' }));
    expect(await screen.findByText('Política salva')).toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: 'Frequência' }));
    await user.click(await screen.findByRole('option', { name: 'Diário' }));
    expect(screen.queryByText('Política salva')).not.toBeInTheDocument();
  });
});
