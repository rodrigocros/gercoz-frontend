import { render, screen } from '@testing-library/react';
import RendimentoPage from './page';
import {
  useCatalogFactors,
  useCatalogMeta,
  useCreateCatalogFactor,
  useDeleteCatalogFactor,
  useUpdateCatalogFactor,
} from '@/hooks/use-yields';

jest.mock('@/hooks/use-yields', () => ({
  useCatalogFactors: jest.fn(),
  useCatalogMeta: jest.fn(),
  useCreateCatalogFactor: jest.fn(),
  useUpdateCatalogFactor: jest.fn(),
  useDeleteCatalogFactor: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  (useCreateCatalogFactor as jest.Mock).mockReturnValue({
    mutateAsync: jest.fn(),
  });
  (useUpdateCatalogFactor as jest.Mock).mockReturnValue({
    mutateAsync: jest.fn(),
  });
  (useDeleteCatalogFactor as jest.Mock).mockReturnValue({
    mutateAsync: jest.fn(),
  });
  (useCatalogFactors as jest.Mock).mockReturnValue({
    data: [],
    isLoading: false,
  });
  (useCatalogMeta as jest.Mock).mockReturnValue({
    data: {
      categories: [],
      foods: [],
      methods: [],
      factorTypes: [],
      presentations: [],
      statuses: [],
      sources: [],
      denominators: [],
      numerators: [],
    },
  });
});

describe('RendimentoPage', () => {
  it('renderiza uma única seção de catálogo de fatores', () => {
    render(<RendimentoPage />);

    expect(
      screen.getByRole('heading', { name: 'Rendimento' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Catálogo de referência e fatores cadastrados'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Catálogo de fatores' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Fatores manuais' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByText('Ensaios')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Novo fator' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Nenhum fator encontrado no catálogo.'),
    ).toBeInTheDocument();
  });
});
