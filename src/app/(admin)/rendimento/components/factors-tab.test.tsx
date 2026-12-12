import userEvent from '@testing-library/user-event';
import { render, screen, fireEvent } from '@testing-library/react';
import FactorsTab from './factors-tab';
import {
  useYieldFactors,
  useCreateYieldFactor,
  useUpdateYieldFactor,
  useApproveYieldFactor,
  useDeactivateYieldFactor,
} from '@/hooks/use-yields';
import { useIngredients } from '@/hooks/use-ingredients';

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

const mockCreate = { mutateAsync: jest.fn(), isPending: false };
const mockUpdate = { mutateAsync: jest.fn(), isPending: false };
const mockApprove = { mutate: jest.fn(), isPending: false };
const mockDeactivate = { mutate: jest.fn(), isPending: false };

const baseFactor = {
  id: 'f1',
  restaurantId: 'r1',
  ingredientId: 'ing-1',
  kind: 'FC' as const,
  value: 1.1,
  cut: null,
  method: null,
  equipment: null,
  weighingPoint: null,
  source: null,
  sourceRef: null,
  notes: null,
  sampleSize: null,
  validFrom: null,
  validTo: null,
  status: 'APPROVED' as const,
  createdBy: 'u1',
  approvedBy: 'u1',
  approvedAt: '2026-12-12T12:00:00.000Z',
  createdAt: '2026-12-01T12:00:00.000Z',
  updatedAt: '2026-12-12T12:00:00.000Z',
};

const ingredients = [
  { id: 'ing-1', name: 'Frango inteiro', unit: 'KG', costPrice: 10, stock: 1, minStock: 0, isActive: true },
  { id: 'ing-2', name: 'Peito de frango', unit: 'KG', costPrice: 20, stock: 1, minStock: 0, isActive: false },
];

beforeEach(() => {
  jest.clearAllMocks();
  (useYieldFactors as jest.Mock).mockReturnValue({ data: [], isLoading: false });
  (useCreateYieldFactor as jest.Mock).mockReturnValue(mockCreate);
  (useUpdateYieldFactor as jest.Mock).mockReturnValue(mockUpdate);
  (useApproveYieldFactor as jest.Mock).mockReturnValue(mockApprove);
  (useDeactivateYieldFactor as jest.Mock).mockReturnValue(mockDeactivate);
  (useIngredients as jest.Mock).mockReturnValue({ data: ingredients });
});

const renderTab = (ingredientId = '') =>
  render(<FactorsTab ingredientId={ingredientId} onIngredientChange={jest.fn()} />);

describe('FactorsTab', () => {
  it('lista o fator com nome do insumo, tipo, valor, status e vigência', () => {
    (useYieldFactors as jest.Mock).mockReturnValue({
      data: [baseFactor],
      isLoading: false,
    });

    renderTab();

    expect(screen.getByText('Frango inteiro')).toBeInTheDocument();
    expect(screen.getByText('FC')).toBeInTheDocument();
    expect(screen.getByText('1,1')).toBeInTheDocument();
    expect(screen.getByText('Homologado')).toBeInTheDocument();
    expect(screen.getByText('Sem vigência')).toBeInTheDocument();
  });

  it('mostra "Geral" e "—" quando o insumo é nulo ou desconhecido', () => {
    (useYieldFactors as jest.Mock).mockReturnValue({
      data: [{ ...baseFactor, ingredientId: null }],
      isLoading: false,
    });
    const { unmount } = renderTab();

    expect(screen.getByText('Geral')).toBeInTheDocument();
    unmount();

    (useYieldFactors as jest.Mock).mockReturnValue({
      data: [{ ...baseFactor, ingredientId: 'ing-unknown' }],
      isLoading: false,
    });
    renderTab();

    expect(screen.getAllByRole('row')[1]).toHaveTextContent('—');
  });

  it('filtra por status e omite params vazios', async () => {
    const user = userEvent.setup();
    renderTab();

    expect(useYieldFactors).toHaveBeenLastCalledWith({});

    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'Homologado' }));

    expect(useYieldFactors).toHaveBeenLastCalledWith({ status: 'APPROVED' });
  });

  it('homologa após confirmação e mantém o diálogo aberto com o erro da API', async () => {
    (useYieldFactors as jest.Mock).mockReturnValue({
      data: [{ ...baseFactor, status: 'REFERENCE' }],
      isLoading: false,
    });
    mockApprove.mutate.mockImplementationOnce((_vars, options) => {
      options?.onError?.({
        response: {
          data: { message: 'Ensaio AF-R07 exige ao menos 3 lotes comparáveis' },
        },
      });
    });

    renderTab();

    fireEvent.click(screen.getByRole('button', { name: 'Homologar' }));
    expect(
      screen.getByText('O fator passa a valer em novas revisões.'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect(mockApprove.mutate.mock.calls[0][0]).toEqual({ id: 'f1' });
    expect(
      await screen.findByText('Ensaio AF-R07 exige ao menos 3 lotes comparáveis'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('O fator passa a valer em novas revisões.'),
    ).toBeInTheDocument();
  });

  it('avisa no diálogo de homologação que fator medido exige 3 ensaios', () => {
    (useYieldFactors as jest.Mock).mockReturnValue({
      data: [{ ...baseFactor, status: 'MEASURED' }],
      isLoading: false,
    });

    renderTab();

    fireEvent.click(screen.getByRole('button', { name: 'Homologar' }));

    expect(
      screen.getByText(
        'O fator passa a valer em novas revisões. Fator medido exige ao menos 3 ensaios comparáveis.',
      ),
    ).toBeInTheDocument();
  });

  it('inativa após confirmação', () => {
    (useYieldFactors as jest.Mock).mockReturnValue({
      data: [baseFactor],
      isLoading: false,
    });

    renderTab();

    fireEvent.click(screen.getByRole('button', { name: 'Inativar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect(mockDeactivate.mutate.mock.calls[0][0]).toEqual({ id: 'f1' });
  });

  it('não mostra Editar nem Homologar para fator inativo', () => {
    (useYieldFactors as jest.Mock).mockReturnValue({
      data: [{ ...baseFactor, status: 'INACTIVE' }],
      isLoading: false,
    });

    renderTab();

    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Homologar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Inativar' })).not.toBeInTheDocument();
  });

  it('não mostra Editar para fator homologado', () => {
    (useYieldFactors as jest.Mock).mockReturnValue({
      data: [baseFactor],
      isLoading: false,
    });

    renderTab();

    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Homologar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Inativar' })).toBeInTheDocument();
  });

  it('cria um fator com valor decimal usando vírgula', async () => {
    mockCreate.mutateAsync.mockResolvedValueOnce({});
    renderTab();

    fireEvent.click(screen.getByRole('button', { name: 'Novo fator' }));
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '1,25' } });
    fireEvent.click(screen.getByRole('combobox', { name: 'Tipo' }));
    fireEvent.click(screen.getByRole('option', { name: 'FC' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('button', { name: 'Novo fator' })).toBeInTheDocument();
    expect(mockCreate.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'FC', value: 1.25 }),
    );
  });

  it('abre a edição de fator de referência com o valor em vírgula', () => {
    (useYieldFactors as jest.Mock).mockReturnValue({
      data: [{ ...baseFactor, status: 'REFERENCE' }],
      isLoading: false,
    });

    renderTab();

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));

    expect(screen.getByLabelText('Valor')).toHaveValue('1,1');
  });

  it('bloqueia valor inválido e não chama a API', async () => {
    renderTab();

    fireEvent.click(screen.getByRole('button', { name: 'Novo fator' }));
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('Valor deve ser maior que zero')).toBeInTheDocument();
    expect(mockCreate.mutateAsync).not.toHaveBeenCalled();
  });

  it('mostra o vazio conforme os filtros', () => {
    const { unmount } = renderTab();
    expect(screen.getByText('Nenhum fator cadastrado.')).toBeInTheDocument();
    unmount();

    renderTab('ing-1');
    expect(
      screen.getByText('Nenhum fator encontrado para os filtros.'),
    ).toBeInTheDocument();
  });
});
