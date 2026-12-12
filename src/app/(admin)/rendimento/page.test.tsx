import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import RendimentoPage from './page';
import {
  useAggregateTrials,
  useApproveYieldFactor,
  useCreateFactorFromTrials,
  useCreateYieldFactor,
  useDeactivateYieldFactor,
  useUpdateYieldFactor,
  useYieldFactors,
  useYieldTrials,
} from '@/hooks/use-yields';
import { useIngredients } from '@/hooks/use-ingredients';
import { useRouter, useSearchParams } from 'next/navigation';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

jest.mock('@/hooks/use-yields', () => ({
  useYieldFactors: jest.fn(),
  useCreateYieldFactor: jest.fn(),
  useUpdateYieldFactor: jest.fn(),
  useApproveYieldFactor: jest.fn(),
  useDeactivateYieldFactor: jest.fn(),
  useYieldTrials: jest.fn(),
  useAggregateTrials: jest.fn(),
  useCreateFactorFromTrials: jest.fn(),
}));

jest.mock('@/hooks/use-ingredients', () => ({
  useIngredients: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: jest.fn() });
  (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(''));
  (useYieldFactors as jest.Mock).mockReturnValue({ data: [], isLoading: false });
  (useCreateYieldFactor as jest.Mock).mockReturnValue({
    mutateAsync: jest.fn(),
    isPending: false,
  });
  (useUpdateYieldFactor as jest.Mock).mockReturnValue({
    mutateAsync: jest.fn(),
    isPending: false,
  });
  (useApproveYieldFactor as jest.Mock).mockReturnValue({
    mutate: jest.fn(),
    isPending: false,
  });
  (useDeactivateYieldFactor as jest.Mock).mockReturnValue({
    mutate: jest.fn(),
    isPending: false,
  });
  (useYieldTrials as jest.Mock).mockReturnValue({
    data: [],
    isLoading: false,
  });
  (useAggregateTrials as jest.Mock).mockReturnValue({
    mutateAsync: jest.fn(),
    isPending: false,
  });
  (useCreateFactorFromTrials as jest.Mock).mockReturnValue({
    mutateAsync: jest.fn(),
    isPending: false,
  });
  (useIngredients as jest.Mock).mockReturnValue({ data: [] });
});

describe('RendimentoPage', () => {
  it('renderiza o título e as abas Fatores e Ensaios', () => {
    render(<RendimentoPage />);

    expect(
      screen.getByRole('heading', { name: 'Rendimento' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Fatores de rendimento e ensaios AF-R07'),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Fatores' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Ensaios' })).toBeInTheDocument();
  });

  it('renderiza a lista de ensaios e o painel de agregado na aba Ensaios', async () => {
    const user = userEvent.setup();
    render(<RendimentoPage />);

    await user.click(screen.getByRole('tab', { name: 'Ensaios' }));

    expect(
      await screen.findByText('Nenhum ensaio registrado.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Selecione um insumo para agregar.'),
    ).toBeInTheDocument();
  });

  it('abre na aba Ensaios com ?aba=ensaios', () => {
    (useSearchParams as jest.Mock).mockReturnValue(
      new URLSearchParams('aba=ensaios'),
    );

    render(<RendimentoPage />);

    expect(screen.getByRole('tab', { name: 'Ensaios' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('Nenhum ensaio registrado.')).toBeInTheDocument();
  });

  it('aplica o insumo vindo de ?ingrediente=', () => {
    (useSearchParams as jest.Mock).mockReturnValue(
      new URLSearchParams('ingrediente=ing-1'),
    );

    render(<RendimentoPage />);

    expect(useYieldFactors).toHaveBeenLastCalledWith({ ingredientId: 'ing-1' });
  });
});
