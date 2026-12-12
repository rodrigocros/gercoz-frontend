import userEvent from '@testing-library/user-event';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import AggregatePanel from './aggregate-panel';
import {
  useAggregateTrials,
  useCreateFactorFromTrials,
  useYieldTrials,
} from '@/hooks/use-yields';
import {
  dateInputToEndOfDayIso,
  dateInputToStartOfDayIso,
} from '@/lib/datetime';

jest.mock('@/hooks/use-yields', () => ({
  useYieldTrials: jest.fn(),
  useAggregateTrials: jest.fn(),
  useCreateFactorFromTrials: jest.fn(),
}));

const aggregateResult = {
  count: 3,
  totalPb: 16.5,
  totalPl: 15,
  totalPc: 10.8,
  fc: 1.1,
  fco: 0.72,
  globalYield: 0.654545,
  minFco: 0.7,
  maxFco: 0.75,
};

const trial = {
  id: 't1',
  restaurantId: 'r1',
  sheetRevisionId: null,
  ingredientId: 'ing-1',
  factorId: null,
  lotCode: 'L-1',
  operator: 'Ana',
  method: 'Assado',
  equipment: 'Forno',
  weighingPoint: 'Cru',
  notes: null,
  performedAt: '2026-12-01T14:30:00.000Z',
  pb: 5.5,
  pl: 5,
  pc: 3.6,
  trimmings: null,
  broth: null,
  fc: 1.1,
  fco: 0.72,
  globalYield: 0.654545,
  createdAt: '2026-12-01T14:30:00.000Z',
};

const mockAggregate = { mutateAsync: jest.fn(), isPending: false };
const mockCreateFactor = { mutateAsync: jest.fn(), isPending: false };

const PERFORMED_FROM = dateInputToStartOfDayIso('2026-12-01');
const PERFORMED_TO = dateInputToEndOfDayIso('2026-12-31');

const selectOption = async (
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  option: string,
) => {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
};

const fillCriteria = async (user: ReturnType<typeof userEvent.setup>) => {
  fireEvent.change(screen.getByLabelText('De'), {
    target: { value: '2026-12-01' },
  });
  fireEvent.change(screen.getByLabelText('Até'), {
    target: { value: '2026-12-31' },
  });
  await selectOption(user, 'Método', 'Assado');
};

beforeEach(() => {
  jest.clearAllMocks();
  (useYieldTrials as jest.Mock).mockReturnValue({
    data: [trial],
    isLoading: false,
  });
  (useAggregateTrials as jest.Mock).mockReturnValue(mockAggregate);
  (useCreateFactorFromTrials as jest.Mock).mockReturnValue(mockCreateFactor);
  mockAggregate.mutateAsync.mockResolvedValue(aggregateResult);
  mockCreateFactor.mutateAsync.mockResolvedValue({ id: 'f1' });
});

describe('AggregatePanel', () => {
  it('pede um insumo e desabilita o cálculo sem insumo', () => {
    render(<AggregatePanel ingredientId="" onCreated={jest.fn()} />);

    expect(
      screen.getByText('Selecione um insumo para agregar.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Calcular agregado' }),
    ).toBeDisabled();
    expect(useYieldTrials).toHaveBeenCalledWith({});
  });

  it('agrega com os critérios preenchidos, omitindo os vazios', async () => {
    const user = userEvent.setup();
    render(<AggregatePanel ingredientId="ing-1" onCreated={jest.fn()} />);

    expect(useYieldTrials).toHaveBeenCalledWith({ ingredientId: 'ing-1' });

    await fillCriteria(user);
    await user.click(screen.getByRole('button', { name: 'Calcular agregado' }));

    await waitFor(() =>
      expect(mockAggregate.mutateAsync).toHaveBeenCalledWith({
        ingredientId: 'ing-1',
        method: 'Assado',
        performedFrom: PERFORMED_FROM,
        performedTo: PERFORMED_TO,
      }),
    );

    const payload = mockAggregate.mutateAsync.mock.calls[0][0];
    expect(payload).not.toHaveProperty('equipment');
    expect(payload).not.toHaveProperty('weighingPoint');
  });

  it('mostra as somas, fatores e faixa de FCo do agregado', async () => {
    const user = userEvent.setup();
    render(<AggregatePanel ingredientId="ing-1" onCreated={jest.fn()} />);

    await fillCriteria(user);
    await user.click(screen.getByRole('button', { name: 'Calcular agregado' }));

    expect(await screen.findByText('3 ensaios')).toBeInTheDocument();
    expect(screen.getByText('16,5 kg')).toBeInTheDocument();
    expect(screen.getByText('15 kg')).toBeInTheDocument();
    expect(screen.getByText('10,8 kg')).toBeInTheDocument();
    expect(screen.getByText('1,1')).toBeInTheDocument();
    expect(screen.getByText('0,72')).toBeInTheDocument();
    expect(screen.getByText('0,6545')).toBeInTheDocument();
    expect(screen.getByText('0,7')).toBeInTheDocument();
    expect(screen.getByText('0,75')).toBeInTheDocument();
  });

  it('limpa o resultado quando um critério muda, mas mantém ao mudar o tipo', async () => {
    const user = userEvent.setup();
    render(<AggregatePanel ingredientId="ing-1" onCreated={jest.fn()} />);

    await fillCriteria(user);
    await user.click(screen.getByRole('button', { name: 'Calcular agregado' }));
    expect(await screen.findByText('3 ensaios')).toBeInTheDocument();

    await selectOption(user, 'Tipo do fator', 'FC (ΣPB÷ΣPL)');
    expect(screen.getByText('3 ensaios')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Até'), {
      target: { value: '2026-12-30' },
    });
    expect(screen.queryByText('3 ensaios')).not.toBeInTheDocument();
  });

  it('mostra o vazio e desabilita a criação quando não há ensaios comparáveis', async () => {
    const user = userEvent.setup();
    mockAggregate.mutateAsync.mockResolvedValue({
      count: 0,
      totalPb: 0,
      totalPl: 0,
      totalPc: 0,
      fc: null,
      fco: null,
      globalYield: null,
      minFco: null,
      maxFco: null,
    });
    render(<AggregatePanel ingredientId="ing-1" onCreated={jest.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Calcular agregado' }));

    expect(
      await screen.findByText('Nenhum ensaio comparável.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Criar fator medido' }),
    ).toBeDisabled();
  });

  it('reenvia os critérios do cálculo ao criar o fator medido', async () => {
    const user = userEvent.setup();
    const onCreated = jest.fn();
    render(<AggregatePanel ingredientId="ing-1" onCreated={onCreated} />);

    await fillCriteria(user);
    await user.click(screen.getByRole('button', { name: 'Calcular agregado' }));
    expect(await screen.findByText('3 ensaios')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Criar fator medido' }));

    expect(
      screen.getByText('O fator nasce como medido e precisa de homologação.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));

    await waitFor(() =>
      expect(mockCreateFactor.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          ingredientId: 'ing-1',
          kind: 'FCO',
          method: 'Assado',
          performedFrom: PERFORMED_FROM,
          performedTo: PERFORMED_TO,
        }),
      ),
    );

    const payload = mockCreateFactor.mutateAsync.mock.calls[0][0];
    expect(payload).not.toHaveProperty('equipment');
    expect(payload).not.toHaveProperty('weighingPoint');
    expect(onCreated).not.toHaveBeenCalled();

    expect(
      await screen.findByText('Fator medido criado. Homologue na aba Fatores.'),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Ver fator na aba Fatores' }),
    );
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it('mantém o diálogo aberto com o erro da API ao criar', async () => {
    const user = userEvent.setup();
    mockCreateFactor.mutateAsync.mockRejectedValue({
      response: { data: { message: 'Nenhum ensaio comparável' } },
    });
    render(<AggregatePanel ingredientId="ing-1" onCreated={jest.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Calcular agregado' }));
    expect(await screen.findByText('3 ensaios')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Criar fator medido' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nenhum ensaio comparável',
    );
    expect(
      screen.getByText('O fator nasce como medido e precisa de homologação.'),
    ).toBeInTheDocument();
  });

  it('mostra erro da API ao agregar', async () => {
    const user = userEvent.setup();
    mockAggregate.mutateAsync.mockRejectedValue({
      response: { data: { message: 'Falha ao agregar ensaios' } },
    });
    render(<AggregatePanel ingredientId="ing-1" onCreated={jest.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Calcular agregado' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Falha ao agregar ensaios',
    );
  });
});
