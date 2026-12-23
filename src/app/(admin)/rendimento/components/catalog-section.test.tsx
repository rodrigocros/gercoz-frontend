import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, within } from '@testing-library/react';
import CatalogSection from './catalog-section';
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

const meta = {
  categories: [
    { id: 'cat-aves', name: 'Aves' },
    { id: 'cat-bov', name: 'Bovina' },
  ],
  foods: [
    { id: 'food-coxa', name: 'Coxa de frango', categoryIds: ['cat-aves'] },
    { id: 'food-boi', name: 'Patinho', categoryIds: ['cat-bov'] },
  ],
  methods: [{ id: 'met-assada', name: 'Assada' }],
  factorTypes: [{ id: 'type-fcy', name: 'FCy publicado (PC/PL)' }],
  presentations: [{ id: 'pres-1', name: 'Conforme estudo' }],
  statuses: [{ id: 'st-1', name: 'Referência bibliográfica; validar' }],
  sources: [
    {
      id: 'src-1',
      name: 'Pereira (2017), UFCG',
      url: 'https://example.com/fonte.pdf',
    },
  ],
  denominators: [{ id: 'den-1', name: 'Peso cru limpo' }],
  numerators: [{ id: 'num-1', name: 'Peso após cocção' }],
};

const baseFactor = {
  id: 'UFCG-128',
  category: { id: 'cat-aves', name: 'Aves' },
  food: { id: 'food-coxa', name: 'Coxa de frango' },
  descricaoOriginal: 'Coxa de frango',
  method: { id: 'met-assada', name: 'Assada' },
  metodoOriginal: 'Assada',
  presentation: { id: 'pres-1', name: 'Conforme estudo' },
  factorType: { id: 'type-fcy', name: 'FCy publicado (PC/PL)' },
  fator: 0.63,
  rendimentoPercentual: 63,
  fatorComResiduos: null,
  sampleSize: null,
  incerteza: 'DP ± 0.01',
  minFactor: null,
  maxFactor: null,
  tempCentroEstudoC: null,
  denominator: { id: 'den-1', name: 'Peso cru limpo' },
  numerator: { id: 'num-1', name: 'Peso após cocção' },
  source: {
    id: 'src-1',
    name: 'Pereira (2017), UFCG',
    url: 'https://example.com/fonte.pdf',
  },
  localizador: 'Tabelas 1, 2 e 4',
  status: { id: 'st-1', name: 'Referência bibliográfica; validar' },
  observacao: 'Valor central do estudo.',
  isManual: false,
  createdAt: '2026-12-15T00:00:00.000Z',
};

const manualFactor = {
  ...baseFactor,
  id: 'MAN-ABC',
  isManual: true,
  fator: 0.7,
  rendimentoPercentual: 70,
};

const deleteMutate = jest.fn();
const createMutate = jest.fn();
const updateMutate = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  deleteMutate.mockResolvedValue({});
  createMutate.mockResolvedValue({});
  updateMutate.mockResolvedValue({});
  (useCatalogMeta as jest.Mock).mockReturnValue({ data: meta });
  (useCatalogFactors as jest.Mock).mockReturnValue({
    data: [baseFactor],
    isLoading: false,
  });
  (useCreateCatalogFactor as jest.Mock).mockReturnValue({
    mutateAsync: createMutate,
  });
  (useUpdateCatalogFactor as jest.Mock).mockReturnValue({
    mutateAsync: updateMutate,
  });
  (useDeleteCatalogFactor as jest.Mock).mockReturnValue({
    mutateAsync: deleteMutate,
  });
});

describe('CatalogSection', () => {
  it('lista registros do catálogo com os campos principais', () => {
    render(<CatalogSection />);

    expect(useCatalogFactors).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 50,
    });
    const row = screen.getAllByRole('row')[1];
    expect(row).toHaveTextContent('Coxa de frango');
    expect(row).toHaveTextContent('UFCG-128');
    expect(row).toHaveTextContent('Assada');
    expect(row).toHaveTextContent('0,63');
    expect(row).toHaveTextContent('63,00%');
    expect(row).toHaveTextContent('Pereira (2017), UFCG');
    expect(row).toHaveTextContent('Referência bibliográfica; validar');
    expect(row).not.toHaveTextContent('Editar');
  });

  it('envia filtros de categoria e busca para a API', async () => {
    const user = userEvent.setup();
    render(<CatalogSection />);

    await user.click(screen.getByRole('combobox', { name: 'Categoria' }));
    await user.click(await screen.findByRole('option', { name: 'Aves' }));

    expect(useCatalogFactors).toHaveBeenLastCalledWith({
      categoryId: 'cat-aves',
      page: 1,
      pageSize: 50,
    });

    await user.type(screen.getByLabelText('Buscar'), 'frango');
    expect(useCatalogFactors).toHaveBeenLastCalledWith({
      categoryId: 'cat-aves',
      search: 'frango',
      page: 1,
      pageSize: 50,
    });
  });

  it('mostra estado vazio quando não há registros', () => {
    (useCatalogFactors as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });

    render(<CatalogSection />);

    expect(
      screen.getByText('Nenhum fator encontrado no catálogo.'),
    ).toBeInTheDocument();
  });

  it('permite criar novo fator manual a partir do catálogo', async () => {
    const user = userEvent.setup();
    render(<CatalogSection />);

    await user.click(screen.getByRole('button', { name: 'Novo fator' }));
    expect(
      screen.getByRole('heading', { name: 'Novo fator' }),
    ).toBeInTheDocument();

    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText('Categoria'), 'Aves');
    await user.type(dialog.getByLabelText('Alimento'), 'Coxa de frango');
    await user.type(dialog.getByLabelText('Método'), 'Assada');
    await user.type(dialog.getByLabelText('Tipo de fator'), 'FCy publicado (PC/PL)');
    await user.type(dialog.getByLabelText('Fator'), '0,63');
    await user.type(dialog.getByLabelText('Base denominador'), 'Peso cru limpo');
    await user.type(dialog.getByLabelText('Base numerador'), 'Peso após cocção');
    await user.type(dialog.getByLabelText('Fonte'), 'Pereira (2017), UFCG');
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(createMutate).toHaveBeenCalled());
    expect(createMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'Aves',
        food: 'Coxa de frango',
        method: 'Assada',
        factorType: 'FCy publicado (PC/PL)',
        fator: 0.63,
        baseDenominador: 'Peso cru limpo',
        baseNumerador: 'Peso após cocção',
        fonte: 'Pereira (2017), UFCG',
      }),
    );
  });

  it('edita e exclui apenas fatores manuais', async () => {
    const user = userEvent.setup();
    (useCatalogFactors as jest.Mock).mockReturnValue({
      data: [manualFactor],
      isLoading: false,
    });
    render(<CatalogSection />);

    await user.click(screen.getByRole('button', { name: 'Editar' }));
    expect(
      screen.getByRole('heading', { name: 'Editar fator' }),
    ).toBeInTheDocument();
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByLabelText('Alimento')).toHaveValue('Coxa de frango');

    await user.click(dialog.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(updateMutate).toHaveBeenCalled());
    expect(updateMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'MAN-ABC', fator: 0.7 }),
    );
  });

  it('exclui fator manual e mostra erro da API', async () => {
    const user = userEvent.setup();
    (useCatalogFactors as jest.Mock).mockReturnValue({
      data: [manualFactor],
      isLoading: false,
    });
    deleteMutate.mockRejectedValueOnce({
      response: { data: { message: 'Fator está em uso' } },
    });
    render(<CatalogSection />);

    await user.click(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Fator está em uso'),
    );
    expect(deleteMutate).toHaveBeenCalledWith({ id: 'MAN-ABC' });
  });


  it('valida obrigatórios e números por campo antes de salvar', async () => {
    const user = userEvent.setup();
    render(<CatalogSection />);

    await user.click(screen.getByRole('button', { name: 'Novo fator' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));

    expect(dialog.getByText('Categoria é obrigatória')).toBeInTheDocument();
    expect(dialog.getByText('Alimento é obrigatório')).toBeInTheDocument();
    expect(dialog.getByText('Método é obrigatório')).toBeInTheDocument();
    expect(dialog.getByText('Tipo de fator é obrigatório')).toBeInTheDocument();
    expect(
      dialog.getByText('Base denominador é obrigatória'),
    ).toBeInTheDocument();
    expect(
      dialog.getByText('Base numerador é obrigatória'),
    ).toBeInTheDocument();
    expect(dialog.getByText('Fonte é obrigatória')).toBeInTheDocument();
    expect(dialog.getByText('Fator é obrigatório')).toBeInTheDocument();
    expect(createMutate).not.toHaveBeenCalled();

    await user.type(dialog.getByLabelText('Categoria'), 'Aves');
    await user.type(dialog.getByLabelText('Alimento'), 'Coxa de frango');
    await user.type(dialog.getByLabelText('Método'), 'Assada');
    await user.type(dialog.getByLabelText('Tipo de fator'), 'FCy publicado (PC/PL)');
    await user.type(dialog.getByLabelText('Fator'), '0,63');
    await user.type(dialog.getByLabelText('Base denominador'), 'Peso cru limpo');
    await user.type(dialog.getByLabelText('Base numerador'), 'Peso após cocção');
    await user.type(dialog.getByLabelText('Fonte'), 'Pereira (2017), UFCG');
    await user.type(dialog.getByLabelText('Amostras'), '1,5');
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));

    expect(
      dialog.getByText('Amostras deve ser um número inteiro maior que zero'),
    ).toBeInTheDocument();
    expect(createMutate).not.toHaveBeenCalled();
    expect(dialog.getByLabelText('Amostras')).toHaveAttribute(
      'aria-invalid',
      'true',
    );

    await user.clear(dialog.getByLabelText('Amostras'));
    await user.type(dialog.getByLabelText('Amostras'), '3');
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(createMutate).toHaveBeenCalled());
  });
});
