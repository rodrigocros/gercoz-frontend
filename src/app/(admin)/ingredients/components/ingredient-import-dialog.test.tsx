import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import IngredientImportDialog from './ingredient-import-dialog';
import {
  useImportIngredients,
  usePreviewIngredientImport,
} from '@/hooks/use-ingredients';

jest.mock('@/hooks/use-ingredients', () => ({
  usePreviewIngredientImport: jest.fn(),
  useImportIngredients: jest.fn(),
}));

const mockPreview = jest.fn();
const mockImport = jest.fn();

const makeFile = (content: string, name = 'insumos.csv') => {
  const file = new File([content], name, { type: 'text/csv' });
  Object.defineProperty(file, 'text', {
    value: () => Promise.resolve(content),
  });
  return file;
};

const previewFixture = {
  totalRows: 588,
  newCount: 588,
  existingCount: 0,
  duplicateCount: 0,
  invalidCount: 0,
  byCategory: [
    { category: 'Hortifruti', count: 139 },
    { category: 'Proteínas', count: 116 },
  ],
  rows: [
    {
      line: 2,
      name: 'Alface',
      category: 'Hortifruti',
      unit: 'UN',
      minStock: 0,
      status: 'NEW' as const,
      errors: [],
    },
    {
      line: 3,
      name: 'Arroz',
      category: 'Grãos e farinhas',
      unit: 'KG',
      minStock: 0,
      status: 'INVALID' as const,
      errors: ['Unidade inválida'],
    },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockPreview.mockResolvedValue(previewFixture);
  mockImport.mockResolvedValue({
    createdCount: 588,
    skippedCount: 0,
    byCategory: previewFixture.byCategory,
  });
  (usePreviewIngredientImport as jest.Mock).mockReturnValue({
    mutateAsync: mockPreview,
    isPending: false,
  });
  (useImportIngredients as jest.Mock).mockReturnValue({
    mutateAsync: mockImport,
    isPending: false,
  });
});

describe('IngredientImportDialog', () => {
  it('lê o arquivo, exibe prévia com contagens, categorias, linhas e erros', async () => {
    const user = userEvent.setup();
    render(<IngredientImportDialog open onOpenChange={jest.fn()} />);

    await user.upload(
      screen.getByLabelText('Arquivo CSV'),
      makeFile('nome;categoria;unidade\nAlface;Hortifruti;UN'),
    );

    await waitFor(() =>
      expect(mockPreview).toHaveBeenCalledWith({
        csv: 'nome;categoria;unidade\nAlface;Hortifruti;UN',
        filename: 'insumos.csv',
      }),
    );
    expect(await screen.findByText('Prévia da importação')).toBeInTheDocument();
    expect(screen.getByText('Total: 588 linhas')).toBeInTheDocument();
    expect(screen.getByText('Novos: 588')).toBeInTheDocument();
    expect(screen.getByText('Existentes: 0')).toBeInTheDocument();
    expect(screen.getByText('Duplicados: 0')).toBeInTheDocument();
    expect(screen.getByText('Inválidos: 0')).toBeInTheDocument();
    expect(screen.getAllByText('Hortifruti').length).toBeGreaterThan(0);
    expect(screen.getByText('139')).toBeInTheDocument();
    expect(screen.getByText('Alface')).toBeInTheDocument();
    expect(screen.getByText('Novo')).toBeInTheDocument();
    expect(screen.getByText('Inválido')).toBeInTheDocument();
    expect(screen.getByText('Unidade inválida')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Importar 588 insumos' }),
    ).toBeEnabled();
  });

  it('importa e mostra o resultado com contagem de importados e ignorados', async () => {
    const user = userEvent.setup();
    render(<IngredientImportDialog open onOpenChange={jest.fn()} />);

    await user.upload(screen.getByLabelText('Arquivo CSV'), makeFile('csv'));
    await screen.findByText('Prévia da importação');
    await user.click(
      screen.getByRole('button', { name: 'Importar 588 insumos' }),
    );

    await waitFor(() =>
      expect(mockImport).toHaveBeenCalledWith({
        csv: 'csv',
        filename: 'insumos.csv',
      }),
    );
    expect(
      await screen.findByText('588 insumos importados'),
    ).toBeInTheDocument();
    expect(screen.getByText('0 ignorados')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeInTheDocument();
  });

  it('desabilita importar quando não há novos insumos', async () => {
    mockPreview.mockResolvedValueOnce({
      ...previewFixture,
      newCount: 0,
      existingCount: 588,
      byCategory: [],
    });
    const user = userEvent.setup();
    render(<IngredientImportDialog open onOpenChange={jest.fn()} />);

    await user.upload(screen.getByLabelText('Arquivo CSV'), makeFile('csv'));
    await screen.findByText('Prévia da importação');

    expect(
      screen.getByRole('button', { name: 'Importar 0 insumos' }),
    ).toBeDisabled();
  });

  it('usa singular quando há um novo insumo', async () => {
    mockPreview.mockResolvedValueOnce({
      ...previewFixture,
      totalRows: 1,
      newCount: 1,
    });
    const user = userEvent.setup();
    render(<IngredientImportDialog open onOpenChange={jest.fn()} />);

    await user.upload(screen.getByLabelText('Arquivo CSV'), makeFile('csv'));
    await screen.findByText('Prévia da importação');

    expect(
      screen.getByRole('button', { name: 'Importar 1 insumo' }),
    ).toBeEnabled();
  });

  it('exibe erro da API em alerta', async () => {
    mockPreview.mockRejectedValueOnce({
      response: { data: { message: 'CSV inválido' } },
    });
    const user = userEvent.setup();
    render(<IngredientImportDialog open onOpenChange={jest.fn()} />);

    await user.upload(screen.getByLabelText('Arquivo CSV'), makeFile('csv'));

    expect(await screen.findByRole('alert')).toHaveTextContent('CSV inválido');
  });

  it('limpa o estado ao fechar', async () => {
    const user = userEvent.setup();
    const onOpenChange = jest.fn();
    const { rerender } = render(
      <IngredientImportDialog open onOpenChange={onOpenChange} />,
    );
    await user.upload(screen.getByLabelText('Arquivo CSV'), makeFile('csv'));
    await screen.findByText('Prévia da importação');
    await user.click(screen.getByRole('button', { name: 'Importar 588 insumos' }));
    await screen.findByText('588 insumos importados');

    rerender(<IngredientImportDialog open={false} onOpenChange={onOpenChange} />);
    rerender(<IngredientImportDialog open onOpenChange={onOpenChange} />);

    expect(screen.queryByText('Prévia da importação')).not.toBeInTheDocument();
    expect(
      screen.queryByText('588 insumos importados'),
    ).not.toBeInTheDocument();
  });
});
