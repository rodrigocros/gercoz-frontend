import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DraftEditor from './draft-editor';
import {
  useTechnicalSheet,
  useTechnicalSheetRevision,
  useUpdateRevision,
} from '@/hooks/use-technical-sheets';
import { useSheetTotals } from '@/hooks/use-sheet-totals';
import { useIngredients } from '@/hooks/use-ingredients';
import { useCatalogFactors } from '@/hooks/use-yields';
import { useRouter } from 'next/navigation';
import type { YieldCatalogFactor } from '@/types/yields';

jest.mock('@/hooks/use-technical-sheets');
jest.mock('@/hooks/use-sheet-totals');
jest.mock('@/hooks/use-ingredients');
jest.mock('@/hooks/use-items', () => ({
  useItemLookups: jest.fn(() => ({
    data: [
      {
        id: 'ing-1',
        name: 'Frango inteiro',
        unit: 'KG',
        costPrice: 20,
        canPurchase: true,
        canIngredient: true,
        canProduce: false,
      },
      {
        id: 'inter-1',
        name: 'Molho base',
        unit: 'KG',
        costPrice: 12,
        canPurchase: false,
        canIngredient: true,
        canProduce: true,
      },
      {
        id: 'prod-1',
        name: 'Bolo de cenoura',
        unit: 'KG',
        costPrice: 20,
        salePrice: 30,
        canPurchase: false,
        canIngredient: false,
        canProduce: true,
        canSell: true,
      },
    ],
  })),
}));
jest.mock('@/hooks/use-yields', () => ({ useCatalogFactors: jest.fn() }));
jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));

const mockReplace = jest.fn();
const mockSave = jest.fn();

const draftRevision = {
  id: 'r1', sheetId: 's1', revisionNumber: 2, status: 'DRAFT',
  yieldWeight: 3.6, yieldUnit: 'KG', standardPortion: 150, portionUnit: 'G', plannedPortions: 24,
  leftoverPolicy: 'ALL_TO_PORTIONS', packagingCost: null, otherCosts: null,
  allocationMethod: 'WEIGHT_OR_QUANTITY', outputs: [],
  items: [{ id: 'i1', revisionId: 'r1', sortOrder: 0, kind: 'INGREDIENT', ingredientId: 'ing-1',
    subrecipeRevisionId: null, base: 'PC', quantity: 3.6, unit: 'KG', fc: 1.1, fco: 0.72, notes: null }],
  steps: [], allergens: [],
};

const totals = {
  targetUseful: 3.6, usefulWeight: 3.6, scale: 1, yieldMode: 'FORMULATION',
  yieldWeight: 3.6, yieldUnit: 'KG', standardPortion: 150, portionUnit: 'G',
  plannedPortions: 24, leftover: 0, leftoverValue: 0, costTotal: 72,
  costComplete: true, costPerKgUseful: 20, costAssignedToPortions: 72,
  costPerPortion: 3, packagingCost: 0, otherCosts: 0, purchaseNeeds: [],
  missingPrices: [], items: [],
};

const approvedFc: YieldCatalogFactor = {
  id: 'f1',
  category: { id: 'cat-1', name: 'Aves' },
  food: { id: 'food-1', name: 'Frango inteiro' },
  descricaoOriginal: 'Frango inteiro',
  method: { id: 'met-1', name: 'Assado' },
  metodoOriginal: 'Assado',
  presentation: { id: 'pres-1', name: 'Conforme estudo' },
  factorType: { id: 'type-1', name: 'FCy publicado (PC/PL)' },
  fator: 1.1,
  rendimentoPercentual: 110,
  fatorComResiduos: null,
  sampleSize: null,
  incerteza: null,
  minFactor: null,
  maxFactor: null,
  tempCentroEstudoC: null,
  denominator: { id: 'den-1', name: 'Peso cru limpo' },
  numerator: { id: 'num-1', name: 'Peso após cocção' },
  source: { id: 'src-1', name: 'Pereira (2017), UFCG', url: null },
  localizador: null,
  status: { id: 'st-1', name: 'Referência bibliográfica; validar' },
  observacao: null,
  isManual: false,
  createdAt: '2026-12-15T00:00:00.000Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ replace: mockReplace, push: jest.fn() });
  (useTechnicalSheet as jest.Mock).mockReturnValue({
    data: {
      id: 's1',
      code: 'PROT-001',
      name: 'Peito de frango desfiado',
      sector: 'Cozinha',
      isActive: true,
    },
  });
  (useTechnicalSheetRevision as jest.Mock).mockReturnValue({ data: draftRevision, isLoading: false });
  (useUpdateRevision as jest.Mock).mockReturnValue({ mutateAsync: mockSave, isPending: false });
  (useSheetTotals as jest.Mock).mockReturnValue({ totals, isCalculating: false, error: null });
  (useIngredients as jest.Mock).mockReturnValue({ data: [{ id: 'ing-1', name: 'Frango inteiro', unit: 'KG', isActive: true }] });
  (useCatalogFactors as jest.Mock).mockReturnValue({ data: [], isLoading: false, error: null });
});

describe('DraftEditor', () => {
  it('mantém o cabeçalho da ficha técnica no editor de rascunho', () => {
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(screen.getByRole('heading', { name: 'PROT-001' })).toBeInTheDocument();
    expect(screen.getByText('Peito de frango desfiado')).toBeInTheDocument();
    expect(screen.getByText('Setor: Cozinha')).toBeInTheDocument();
    expect(screen.queryByText('Ativa')).not.toBeInTheDocument();
    expect(screen.getByText('Revisão 2')).toBeInTheDocument();
    expect(screen.getByText('Rascunho')).toBeInTheDocument();
  });

  it('mostra totais do servidor no rodapé', () => {
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(screen.getAllByText('R$ 72,00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('R$ 3,00').length).toBeGreaterThan(0);
  });

  it('avisa preço ausente sem esconder os totais', () => {
    (useSheetTotals as jest.Mock).mockReturnValue({
      totals: { ...totals, costComplete: false, missingPrices: ['Frango inteiro'] },
      isCalculating: false, error: null,
    });
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(screen.getByText('Custo incompleto — preço ausente: Frango inteiro')).toBeInTheDocument();
  });

  it('mostra erro de unidade e mantém os últimos totais', () => {
    (useSheetTotals as jest.Mock).mockReturnValue({
      totals, isCalculating: false, error: 'Unidades incompatíveis',
    });
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Unidades incompatíveis');
    expect(screen.getAllByText('R$ 72,00').length).toBeGreaterThan(0);
  });

  it('salva o rascunho com a quantidade digitada com vírgula', async () => {
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    fireEvent.change(screen.getByLabelText('Quantidade 1'), { target: { value: '1,25' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(mockSave.mock.calls[0][0].items[0].quantity).toBe(1.25);
  });

  it('oferece cadastro de insumo em nova aba para não perder o rascunho', () => {
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    const link = screen.getByRole('link', { name: 'Cadastrar insumo' });
    expect(link).toHaveAttribute('href', '/ingredients');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('redireciona revisão não-rascunho para o detalhe', () => {
    (useTechnicalSheetRevision as jest.Mock).mockReturnValue({
      data: { ...draftRevision, status: 'APPROVED' }, isLoading: false,
    });
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(mockReplace).toHaveBeenCalledWith('/fichas/s1');
  });

  it('adiciona etapa de processo e envia no rascunho', async () => {
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    fireEvent.click(screen.getByRole('tab', { name: 'Processo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar etapa' }));
    fireEvent.change(screen.getByLabelText('Procedimento 1'), { target: { value: 'Refrigerar' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(mockSave.mock.calls[0][0].steps).toEqual([{ sortOrder: 0, procedure: 'Refrigerar' }]);
  });

  it('adiciona alergênico com risco de contaminação', async () => {
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar alergênico' }));
    fireEvent.change(screen.getByLabelText('Alergênico 1'), { target: { value: 'Leite' } });
    fireEvent.click(screen.getByLabelText('Risco de contaminação cruzada 1'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(mockSave.mock.calls[0][0].allergens).toEqual([{ name: 'Leite', crossContaminationRisk: true }]);
  });

  it('envia embalagem e outros custos', async () => {
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    fireEvent.click(screen.getByRole('tab', { name: 'Custos' }));
    fireEvent.change(screen.getByLabelText('Embalagem'), { target: { value: '5,50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(mockSave.mock.calls[0][0].packagingCost).toBe(5.5);
  });

  it('desabilita o salvamento e avisa enquanto carrega os fatores', () => {
    (useCatalogFactors as jest.Mock).mockReturnValue({ data: undefined, isLoading: true, error: null });
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(screen.getByText('Carregando fatores…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled();
  });

  it('envia fcoFactorId, omite fco e mantém fc manual no payload', async () => {
    (useTechnicalSheetRevision as jest.Mock).mockReturnValue({
      data: {
        ...draftRevision,
        items: [{ ...draftRevision.items[0], factorId: 'f1', fcoFactorId: 'f1' }],
      },
      isLoading: false,
    });
    (useCatalogFactors as jest.Mock).mockReturnValue({ data: [approvedFc], isLoading: false, error: null });

    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());

    expect(mockSave.mock.calls[0][0].items[0].factorId).toBeUndefined();
    expect(mockSave.mock.calls[0][0].items[0].fc).toBe(1.1);
    expect(mockSave.mock.calls[0][0].items[0].fcoFactorId).toBe('f1');
    expect(mockSave.mock.calls[0][0].items[0].fco).toBeUndefined();
  });

  it('bloqueia salvamento quando o fator de FCo não está mais no catálogo', () => {
    (useTechnicalSheetRevision as jest.Mock).mockReturnValue({
      data: {
        ...draftRevision,
        items: [{ ...draftRevision.items[0], fcoFactorId: 'f1' }],
      },
      isLoading: false,
    });
    (useCatalogFactors as jest.Mock).mockReturnValue({ data: [], isLoading: false, error: null });

    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('não está mais disponível');
  });

  it('bloqueia salvamento quando o fator de FCo não se aplica à base', () => {
    (useTechnicalSheetRevision as jest.Mock).mockReturnValue({
      data: {
        ...draftRevision,
        items: [{ ...draftRevision.items[0], base: 'PB', fcoFactorId: 'f1' }],
      },
      isLoading: false,
    });
    (useCatalogFactors as jest.Mock).mockReturnValue({ data: [approvedFc], isLoading: false, error: null });

    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('não se aplica à base PB');
  });

  it('salva normalmente sem conflitos de fator', async () => {
    (useCatalogFactors as jest.Mock).mockReturnValue({ data: [], isLoading: false, error: null });

    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(mockSave.mock.calls[0][0].items[0].fc).toBe(1.1);
  });

  it('bloqueia salvamento quando falha ao carregar fatores', () => {
    (useCatalogFactors as jest.Mock).mockReturnValue({ data: undefined, isLoading: false, error: new Error('falha') });

    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar os fatores.');
  });


  it('mostra Calculando... enquanto os totais ainda não chegaram', () => {
    (useSheetTotals as jest.Mock).mockReturnValue({
      totals: null,
      isCalculating: true,
      error: null,
    });
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(screen.getAllByText(/Calculando\.\.\./).length).toBeGreaterThan(0);
  });

  it('mostra aviso de simulação sem saídas e salva com outputs vazio', async () => {
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    fireEvent.click(screen.getByRole('tab', { name: 'Saídas' }));
    expect(
      screen.getByText(
        'Sem SKU de saída: ficha não pode abrir lote; apenas simulação',
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(mockSave.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        allocationMethod: 'WEIGHT_OR_QUANTITY',
        outputs: [],
      }),
    );
  });

  it('envia allocationMethod e outputs no rascunho e no preview de cálculo', async () => {
    const user = userEvent.setup();
    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    await user.click(screen.getByRole('tab', { name: 'Saídas' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar saída' }));
    await user.click(screen.getByRole('combobox', { name: 'SKU de saída 1' }));
    await user.click(
      await screen.findByRole('option', { name: /Bolo de cenoura/ }),
    );
    fireEvent.change(screen.getByLabelText('Quantidade prevista 1'), {
      target: { value: '0,5' },
    });
    await user.click(screen.getByRole('combobox', { name: 'Método de rateio' }));
    await user.click(
      await screen.findByRole('option', { name: 'Valor econômico' }),
    );
    fireEvent.change(
      screen.getByLabelText('Valor econômico unitário (R$) 1'),
      { target: { value: '12' } },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    const saved = mockSave.mock.calls[0][0];
    expect(saved.allocationMethod).toBe('ECONOMIC_VALUE');
    expect(saved.outputs).toEqual([
      {
        itemId: 'prod-1',
        plannedQuantity: 0.5,
        unit: 'KG',
        isPrimary: true,
        isByproduct: false,
        specificUnitCost: 0,
        allocationValue: 12,
        sortOrder: 0,
      },
    ]);

    const previewPayload = (useSheetTotals as jest.Mock).mock.calls.at(-1)?.[0];
    expect(previewPayload).toEqual(
      expect.objectContaining({
        allocationMethod: 'ECONOMIC_VALUE',
        outputs: saved.outputs,
      }),
    );
  });

  it('exibe erro de campo do backend nas saídas sem esconder o formulário', async () => {
    (useTechnicalSheetRevision as jest.Mock).mockReturnValue({
      data: {
        ...draftRevision,
        allocationMethod: 'ECONOMIC_VALUE',
        outputs: [
          {
            id: 'o1', revisionId: 'r1', itemId: 'prod-1', plannedQuantity: 0,
            unit: 'KG', isPrimary: true, isByproduct: false,
            specificUnitCost: 0, allocationValue: 12, sortOrder: 0,
            notes: null,
          },
        ],
      },
      isLoading: false,
    });
    mockSave.mockRejectedValueOnce({
      response: {
        data: {
          message: 'Quantidade prevista deve ser maior que zero',
          fieldErrors: {
            'outputs.0.plannedQuantity':
              'Quantidade prevista deve ser maior que zero',
          },
        },
      },
    });

    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    fireEvent.click(screen.getByRole('tab', { name: 'Saídas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Quantidade prevista deve ser maior que zero',
      ),
    );
    expect(
      screen.getAllByText('Quantidade prevista deve ser maior que zero'),
    ).toHaveLength(2);
  });

  it('exibe erro de output no rodapé ao salvar pela aba Formulação e mantém inline nas Saídas', async () => {
    const message = 'Quantidade prevista deve ser maior que zero';
    (useTechnicalSheetRevision as jest.Mock).mockReturnValue({
      data: {
        ...draftRevision,
        allocationMethod: 'WEIGHT_OR_QUANTITY',
        outputs: [
          {
            id: 'o1', revisionId: 'r1', itemId: 'prod-1', plannedQuantity: 0,
            unit: 'KG', isPrimary: true, isByproduct: false,
            specificUnitCost: 0, allocationValue: null, sortOrder: 0,
            notes: null,
          },
        ],
      },
      isLoading: false,
    });
    mockSave.mockRejectedValueOnce({
      response: {
        data: {
          message,
          fieldErrors: { 'outputs.0.plannedQuantity': message },
        },
      },
    });

    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(screen.getByRole('tab', { name: 'Formulação' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(message),
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Saídas' }));
    expect(screen.getByLabelText('Quantidade prevista 1')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getAllByText(message).length).toBeGreaterThanOrEqual(2);
  });

  it('bloqueia salvamento quando a soma dos percentuais é diferente de 100', () => {
    (useTechnicalSheetRevision as jest.Mock).mockReturnValue({
      data: {
        ...draftRevision,
        allocationMethod: 'PREDEFINED_PERCENTAGE',
        outputs: [
          {
            id: 'o1', revisionId: 'r1', itemId: 'prod-1', plannedQuantity: 1,
            unit: 'KG', isPrimary: true, isByproduct: false,
            specificUnitCost: 0, allocationValue: 40, sortOrder: 0,
            notes: null,
          },
          {
            id: 'o2', revisionId: 'r1', itemId: 'inter-1', plannedQuantity: 1,
            unit: 'KG', isPrimary: false, isByproduct: false,
            specificUnitCost: 0, allocationValue: 40, sortOrder: 1,
            notes: null,
          },
        ],
      },
      isLoading: false,
    });

    render(<DraftEditor sheetId="s1" revisionId="r1" />);
    expect(
      screen.getAllByText(/Soma dos percentuais das saídas deve ser 100%/).length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeDisabled();
  });
});
