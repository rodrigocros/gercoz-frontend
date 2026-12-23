import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import OpenDeviationDialog from './open-deviation-dialog';
import { useCreateDeviation } from '@/hooks/use-deviations';

jest.mock('@/hooks/use-deviations', () => ({
  useCreateDeviation: jest.fn(),
}));

jest.mock('@/hooks/use-ingredients', () => ({
  useIngredients: () => ({ data: [] }),
}));

const mockCreate = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  (useCreateDeviation as jest.Mock).mockReturnValue({
    mutateAsync: mockCreate,
    isPending: false,
  });
});

const fillRequired = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText('Requisito'), 'Temperatura');
  await user.click(screen.getByRole('combobox', { name: 'Gravidade' }));
  await user.click(await screen.findByRole('option', { name: 'Alta' }));
  await user.type(screen.getByLabelText('Descrição'), 'Falha detectada');
  await user.type(screen.getByLabelText('Responsável'), 'João');
  await user.type(
    screen.getByLabelText('Prazo'),
    '2026-12-20T10:00',
  );
};

describe('OpenDeviationDialog', () => {
  it('valida localmente antes de chamar a API', async () => {
    const user = userEvent.setup();
    render(<OpenDeviationDialog open onOpenChange={jest.fn()} orders={[]} />);
    await user.click(screen.getByRole('button', { name: 'Abrir desvio' }));
    expect(await screen.findByText('Informe o requisito')).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('envia o payload montado e chama onCreated', async () => {
    mockCreate.mockResolvedValue({ id: 'dev-9' });
    const onCreated = jest.fn();
    const user = userEvent.setup();
    render(
      <OpenDeviationDialog
        open
        onOpenChange={jest.fn()}
        orders={[]}
        onCreated={onCreated}
      />,
    );
    await fillRequired(user);
    await user.click(screen.getByRole('button', { name: 'Abrir desvio' }));

    await waitFor(() =>
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          requirement: 'Temperatura',
          severity: 'HIGH',
        }),
      ),
    );
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('dev-9'));
  });

  it('mostra erro do backend e mantém o diálogo', async () => {
    mockCreate.mockRejectedValue({
      response: { data: { message: 'Lote não encontrado' } },
    });
    const onOpenChange = jest.fn();
    const user = userEvent.setup();
    render(
      <OpenDeviationDialog open onOpenChange={onOpenChange} orders={[]} />,
    );
    await fillRequired(user);
    await user.click(screen.getByRole('button', { name: 'Abrir desvio' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Lote não encontrado',
    );
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
