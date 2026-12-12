import { render, screen } from '@testing-library/react';
import RendimentoPage from './page';
import {
  useYieldFactors,
  useCreateYieldFactor,
  useUpdateYieldFactor,
  useApproveYieldFactor,
  useDeactivateYieldFactor,
} from '@/hooks/use-yields';
import { useIngredients } from '@/hooks/use-ingredients';
import { useSearchParams } from 'next/navigation';

jest.mock('next/navigation', () => ({
  useSearchParams: jest.fn(),
}));

jest.mock('@/hooks/use-yields', () => ({
  useYieldFactors: jest.fn(),
  useCreateYieldFactor: jest.fn(),
  useUpdateYieldFactor: jest.fn(),
  useApproveYieldFactor: jest.fn(),
  useDeactivateYieldFactor: jest.fn(),
}));

jest.mock('@/hooks/use-ingredients', () => ({
  useIngredients: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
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

  it('aplica o insumo vindo de ?ingrediente=', () => {
    (useSearchParams as jest.Mock).mockReturnValue(
      new URLSearchParams('ingrediente=ing-1'),
    );

    render(<RendimentoPage />);

    expect(useYieldFactors).toHaveBeenLastCalledWith({ ingredientId: 'ing-1' });
  });
});
