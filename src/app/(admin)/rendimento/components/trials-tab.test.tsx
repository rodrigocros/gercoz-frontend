import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { fireEvent, render, screen } from '@testing-library/react';
import TrialsTab from './trials-tab';
import {
  useAggregateTrials,
  useCreateFactorFromTrials,
  useYieldTrials,
} from '@/hooks/use-yields';
import { useIngredients } from '@/hooks/use-ingredients';
import { formatDateTime } from '@/lib/datetime';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

jest.mock('@/hooks/use-yields', () => ({
  useYieldTrials: jest.fn(),
  useAggregateTrials: jest.fn(),
  useCreateFactorFromTrials: jest.fn(),
}));

jest.mock('@/hooks/use-ingredients', () => ({
  useIngredients: jest.fn(),
}));

const mockPush = jest.fn();
const mockAggregate = { mutateAsync: jest.fn(), isPending: false };
const mockCreateFactor = { mutateAsync: jest.fn(), isPending: false };

const ingredients = [
  {
    id: 'ing-1',
    name: 'Frango inteiro',
    unit: 'KG',
    costPrice: 10,
    stock: 1,
    minStock: 0,
    isActive: true,
  },
  {
    id: 'ing-2',
    name: 'Peito de frango',
    unit: 'KG',
    costPrice: 20,
    stock: 1,
    minStock: 0,
    isActive: true,
  },
];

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

function Harness({ initialIngredientId = '' }: { initialIngredientId?: string }) {
  const [ingredientId, setIngredientId] = useState(initialIngredientId);
  return (
    <TrialsTab
      ingredientId={ingredientId}
      onIngredientChange={setIngredientId}
      onFactorCreated={jest.fn()}
    />
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  (useYieldTrials as jest.Mock).mockReturnValue({
    data: [trial],
    isLoading: false,
  });
  (useIngredients as jest.Mock).mockReturnValue({ data: ingredients });
  (useAggregateTrials as jest.Mock).mockReturnValue(mockAggregate);
  (useCreateFactorFromTrials as jest.Mock).mockReturnValue(mockCreateFactor);
  (jest.requireMock('next/navigation').useRouter as jest.Mock).mockReturnValue({
    push: mockPush,
  });
});

describe('TrialsTab', () => {
  it('lista o ensaio com data, insumo, massas e fatores formatados', () => {
    render(<Harness />);

    expect(screen.getByText(formatDateTime(trial.performedAt))).toBeInTheDocument();
    expect(screen.getByText('Frango inteiro')).toBeInTheDocument();
    expect(screen.getByText('L-1')).toBeInTheDocument();
    expect(screen.getByText('5,5 kg')).toBeInTheDocument();
    expect(screen.getByText('5 kg')).toBeInTheDocument();
    expect(screen.getByText('3,6 kg')).toBeInTheDocument();
    expect(screen.getByText('1,1')).toBeInTheDocument();
    expect(screen.getByText('0,72')).toBeInTheDocument();
    expect(screen.getByText('0,6545')).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
  });

  it('navega para o novo ensaio', () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: 'Novo ensaio' }));

    expect(mockPush).toHaveBeenCalledWith('/rendimento/ensaios/novo');
  });

  it('filtra por insumo e omite o parâmetro quando Todos', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    expect(useYieldTrials).toHaveBeenLastCalledWith({});

    await user.click(screen.getByRole('combobox', { name: 'Insumo' }));
    await user.click(await screen.findByRole('option', { name: 'Frango inteiro' }));

    expect(useYieldTrials).toHaveBeenLastCalledWith({ ingredientId: 'ing-1' });

    await user.click(screen.getByRole('combobox', { name: 'Insumo' }));
    await user.click(
      await screen.findByRole('option', { name: 'Todos os insumos' }),
    );

    expect(useYieldTrials).toHaveBeenLastCalledWith({});
  });

  it('mostra o vazio quando não há ensaios', () => {
    (useYieldTrials as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });

    render(<Harness />);

    expect(screen.getByText('Nenhum ensaio registrado.')).toBeInTheDocument();
  });
});
