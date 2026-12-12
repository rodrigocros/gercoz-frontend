import userEvent from '@testing-library/user-event';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import TrialForm from './trial-form';
import { useCreateYieldTrial } from '@/hooks/use-yields';
import { useIngredients } from '@/hooks/use-ingredients';
import { useRouter } from 'next/navigation';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

jest.mock('@/hooks/use-yields', () => ({
  useCreateYieldTrial: jest.fn(),
}));

jest.mock('@/hooks/use-ingredients', () => ({
  useIngredients: jest.fn(),
}));

const mockPush = jest.fn();
const mockMutateAsync = jest.fn();

const ingredients = [
  { id: 'ing-1', name: 'Frango inteiro', unit: 'KG', isActive: true },
];

type User = ReturnType<typeof userEvent.setup>;

const fillRequired = async (user: User) => {
  await user.click(screen.getByRole('combobox', { name: 'Insumo' }));
  await user.click(
    await screen.findByRole('option', { name: 'Frango inteiro' }),
  );
  await user.type(screen.getByLabelText('PB'), '5,5');
  await user.type(screen.getByLabelText('PL'), '5');
  await user.type(screen.getByLabelText('PC'), '3,6');
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  (useCreateYieldTrial as jest.Mock).mockReturnValue({
    mutateAsync: mockMutateAsync,
    isPending: false,
  });
  (useIngredients as jest.Mock).mockReturnValue({ data: ingredients });
});

describe('TrialForm', () => {
  it('valida os campos obrigatórios antes de enviar', async () => {
    const user = userEvent.setup();
    render(<TrialForm />);

    fireEvent.change(screen.getByLabelText('Data e hora'), {
      target: { value: '' },
    });
    await user.click(
      screen.getByRole('button', { name: 'Registrar ensaio' }),
    );

    expect(await screen.findByText('Informe o insumo')).toBeInTheDocument();
    expect(screen.getByText('Informe a data e hora')).toBeInTheDocument();
    expect(screen.getByText('PB deve ser maior que zero')).toBeInTheDocument();
    expect(screen.getByText('PL deve ser maior que zero')).toBeInTheDocument();
    expect(screen.getByText('PC deve ser maior que zero')).toBeInTheDocument();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it('registra o ensaio e mostra FC, FCo e rendimento global da resposta', async () => {
    mockMutateAsync.mockResolvedValue({
      fc: 1.1,
      fco: 0.72,
      globalYield: 0.654545,
    });
    const user = userEvent.setup();
    render(<TrialForm />);

    await fillRequired(user);
    await user.click(
      screen.getByRole('button', { name: 'Registrar ensaio' }),
    );

    expect(await screen.findByText('Ensaio registrado')).toBeInTheDocument();
    expect(mockMutateAsync).toHaveBeenCalledWith({
      ingredientId: 'ing-1',
      performedAt: expect.any(String),
      pb: 5.5,
      pl: 5,
      pc: 3.6,
    });
    expect(screen.getByText('1,1')).toBeInTheDocument();
    expect(screen.getByText('0,72')).toBeInTheDocument();
    expect(screen.getByText('0,6545')).toBeInTheDocument();
  });

  it('envia performedAt como instante ISO', async () => {
    mockMutateAsync.mockResolvedValue({
      fc: 1.1,
      fco: 0.72,
      globalYield: 0.654545,
    });
    const user = userEvent.setup();
    render(<TrialForm />);

    await fillRequired(user);
    fireEvent.change(screen.getByLabelText('Data e hora'), {
      target: { value: '2026-12-10T14:30' },
    });
    await user.click(
      screen.getByRole('button', { name: 'Registrar ensaio' }),
    );

    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled());

    const payload = mockMutateAsync.mock.calls[0][0];
    expect(Number.isNaN(Date.parse(payload.performedAt))).toBe(false);
    expect(payload.performedAt).toBe(
      new Date('2026-12-10T14:30:00').toISOString(),
    );
  });

  it('mostra o erro da API e mantém o formulário preenchido', async () => {
    mockMutateAsync.mockRejectedValue({
      response: { data: { message: 'PB deve ser maior que zero' } },
    });
    const user = userEvent.setup();
    render(<TrialForm />);

    await fillRequired(user);
    await user.click(
      screen.getByRole('button', { name: 'Registrar ensaio' }),
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('PB deve ser maior que zero');
    expect(screen.getByLabelText('PB')).toHaveValue('5,5');
    expect(screen.getByLabelText('PL')).toHaveValue('5');
    expect(
      screen.queryByText('Ensaio registrado'),
    ).not.toBeInTheDocument();
  });

  it('limpa o erro da API ao corrigir um campo e preserva os valores', async () => {
    mockMutateAsync.mockRejectedValue({
      response: { data: { message: 'PB deve ser maior que zero' } },
    });
    const user = userEvent.setup();
    render(<TrialForm />);

    await fillRequired(user);
    await user.click(
      screen.getByRole('button', { name: 'Registrar ensaio' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'PB deve ser maior que zero',
    );

    await user.clear(screen.getByLabelText('PB'));
    await user.type(screen.getByLabelText('PB'), '6,2');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('PB')).toHaveValue('6,2');
    expect(screen.getByLabelText('PL')).toHaveValue('5');
    expect(screen.getByLabelText('PC')).toHaveValue('3,6');
  });

  it('limpa as massas e mantém insumo e metadados ao registrar outro ensaio', async () => {
    mockMutateAsync.mockResolvedValue({
      fc: 1.1,
      fco: 0.72,
      globalYield: 0.654545,
    });
    const user = userEvent.setup();
    render(<TrialForm />);

    await fillRequired(user);
    await user.type(screen.getByLabelText('Aparas'), '1,2');
    await user.type(screen.getByLabelText('Caldo'), '0,8');
    await user.type(screen.getByLabelText('Lote'), 'L-9');
    await user.type(screen.getByLabelText('Operador'), 'Ana');
    await user.type(screen.getByLabelText('Método'), 'Assado');
    await user.type(screen.getByLabelText('Equipamento'), 'Forno');
    await user.type(screen.getByLabelText('Ponto de pesagem'), 'Cru');
    await user.type(screen.getByLabelText('Observações'), 'Teste');
    await user.click(
      screen.getByRole('button', { name: 'Registrar ensaio' }),
    );

    expect(await screen.findByText('Ensaio registrado')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ver ensaios' }));
    expect(mockPush).toHaveBeenCalledWith('/rendimento?aba=ensaios');

    await user.click(
      screen.getByRole('button', { name: 'Registrar outro ensaio' }),
    );

    expect(screen.queryByText('Ensaio registrado')).not.toBeInTheDocument();
    expect(screen.getByLabelText('PB')).toHaveValue('');
    expect(screen.getByLabelText('PL')).toHaveValue('');
    expect(screen.getByLabelText('PC')).toHaveValue('');
    expect(screen.getByLabelText('Aparas')).toHaveValue('');
    expect(screen.getByLabelText('Caldo')).toHaveValue('');
    expect(screen.getByLabelText('Lote')).toHaveValue('');
    expect(screen.getByLabelText('Observações')).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Insumo' })).toHaveTextContent(
      'Frango inteiro',
    );
    expect(screen.getByLabelText('Operador')).toHaveValue('Ana');
    expect(screen.getByLabelText('Método')).toHaveValue('Assado');
    expect(screen.getByLabelText('Equipamento')).toHaveValue('Forno');
    expect(screen.getByLabelText('Ponto de pesagem')).toHaveValue('Cru');
    const performedAt = (
      screen.getByLabelText('Data e hora') as HTMLInputElement
    ).value;
    expect(performedAt).not.toBe('');
    expect(Math.abs(new Date(performedAt).getTime() - Date.now())).toBeLessThan(
      60_000,
    );

    // Insumo preservado: o novo envio reutiliza o insumo e os metadados.
    await user.type(screen.getByLabelText('PB'), '5,5');
    await user.type(screen.getByLabelText('PL'), '5');
    await user.type(screen.getByLabelText('PC'), '3,6');
    await user.click(
      screen.getByRole('button', { name: 'Registrar ensaio' }),
    );

    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(2));
    expect(mockMutateAsync.mock.calls[1][0]).toEqual({
      ingredientId: 'ing-1',
      performedAt: expect.any(String),
      pb: 5.5,
      pl: 5,
      pc: 3.6,
      operator: 'Ana',
      method: 'Assado',
      equipment: 'Forno',
      weighingPoint: 'Cru',
    });
  });
});
