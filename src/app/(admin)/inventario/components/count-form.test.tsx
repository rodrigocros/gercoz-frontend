import userEvent from '@testing-library/user-event';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CountForm from './count-form';
import { useCreateCount, useSectorPolicies } from '@/hooks/use-inventory';
import { useCategories } from '@/hooks/use-products';

jest.mock('@/hooks/use-inventory', () => ({
  useCreateCount: jest.fn(),
  useSectorPolicies: jest.fn(),
}));
jest.mock('@/hooks/use-products', () => ({
  useCategories: jest.fn(),
}));

const mockCreate = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockCreate.mockResolvedValue({ id: 'count-new', type: 'EXTRAORDINARY' });
  (useCreateCount as jest.Mock).mockReturnValue({
    mutateAsync: mockCreate,
    isPending: false,
  });
  (useSectorPolicies as jest.Mock).mockReturnValue({
    data: [{ id: 'p1', sector: 'Câmara fria', frequency: 'WEEKLY' }],
  });
  (useCategories as jest.Mock).mockReturnValue({
    data: [
      { id: 'cat-1', name: 'Carnes' },
      { id: 'cat-2', name: 'Bebidas' },
    ],
  });
});

describe('CountForm', () => {
  it('mostra aviso de contagem aberta e valida tipo obrigatório', async () => {
    const user = userEvent.setup();
    render(<CountForm />);

    expect(
      screen.getByText(/contagem aberta.*bloqueia|contagem aberta/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Salvar contagem' }));
    expect(
      await screen.findByText('Selecione o tipo de contagem'),
    ).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('envia tipo, escopo, data e observações no payload', async () => {
    const user = userEvent.setup();
    const onSuccess = jest.fn();
    render(<CountForm onSuccess={onSuccess} />);

    await user.click(
      screen.getByRole('combobox', { name: 'Tipo de contagem' }),
    );
    await user.click(
      await screen.findByRole('option', { name: 'Extraordinária' }),
    );

    await user.click(screen.getByRole('combobox', { name: 'Frequência (opcional)' }));
    await user.click(await screen.findByRole('option', { name: 'Semanal' }));

    await user.type(screen.getByLabelText('Setor (opcional)'), 'Câmara fria');

    await user.click(
      screen.getByRole('combobox', { name: 'Categoria (opcional)' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Carnes' }));

    fireEvent.change(screen.getByLabelText('Data agendada (opcional)'), {
      target: { value: '2026-12-30' },
    });
    await user.type(
      screen.getByLabelText('Observações (opcional)'),
      'Contagem teste',
    );

    await user.click(screen.getByRole('button', { name: 'Salvar contagem' }));

    await waitFor(() =>
      expect(mockCreate).toHaveBeenCalledWith({
        type: 'EXTRAORDINARY',
        scope: {
          frequency: 'WEEKLY',
          sector: 'Câmara fria',
          categoryId: 'cat-1',
        },
        scheduledFor: '2026-12-30',
        notes: 'Contagem teste',
      }),
    );
    expect(onSuccess).toHaveBeenCalledWith({
      id: 'count-new',
      type: 'EXTRAORDINARY',
    });
  });

  it('envia payload mínimo quando escopo/data/observações ficam vazios', async () => {
    const user = userEvent.setup();
    render(<CountForm />);

    await user.click(
      screen.getByRole('combobox', { name: 'Tipo de contagem' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Diária' }));

    await user.click(screen.getByRole('button', { name: 'Salvar contagem' }));
    await waitFor(() =>
      expect(mockCreate).toHaveBeenCalledWith({ type: 'DAILY' }),
    );
  });

  it('exibe erro 409 de item em contagem aberta sem chamar onSuccess', async () => {
    const user = userEvent.setup();
    const onSuccess = jest.fn();
    mockCreate.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Item Frango já está em contagem aberta' },
      },
    });
    render(<CountForm onSuccess={onSuccess} />);

    await user.click(
      screen.getByRole('combobox', { name: 'Tipo de contagem' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Diária' }));
    await user.click(screen.getByRole('button', { name: 'Salvar contagem' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Item Frango já está em contagem aberta',
    );
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
