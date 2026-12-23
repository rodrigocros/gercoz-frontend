import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FichaDetalhePage from './page';
import {
  useTechnicalSheet, useSubmitRevision, useApproveRevision, useCreateRevision,
  useExportRevisionCsv, useDeactivateTechnicalSheet,
} from '@/hooks/use-technical-sheets';
import { useRevisionTotals } from '@/hooks/use-sheet-totals';
import { useParams, useRouter } from 'next/navigation';

jest.mock('@/hooks/use-technical-sheets');
jest.mock('@/hooks/use-sheet-totals');
jest.mock('next/navigation', () => ({ useParams: jest.fn(), useRouter: jest.fn() }));

const mockPush = jest.fn();
const mutations = {
  submit: jest.fn(), approve: jest.fn(), createRevision: jest.fn(),
  exportCsv: jest.fn(), deactivate: jest.fn(),
};

const revision = (status: string, overrides: Record<string, unknown> = {}) => ({
  id: 'r1', sheetId: 's1', revisionNumber: 1, status,
  yieldWeight: 3.6, yieldUnit: 'KG', standardPortion: 150, portionUnit: 'G', plannedPortions: 24,
  leftoverPolicy: 'ALL_TO_PORTIONS', packagingCost: null, otherCosts: null,
  changeReason: 'Versão inicial', approvedAt: null, supersededAt: null,
  items: [], steps: [], allergens: [],
  ...overrides,
});

const sheet = (current: ReturnType<typeof revision>) => ({
  id: 's1', code: 'PROT-001', name: 'Peito de frango desfiado', isActive: true,
  revisions: [current, revision('APPROVED', { id: 'r0', revisionNumber: 0 })],
});

beforeEach(() => {
  jest.clearAllMocks();
  (useParams as jest.Mock).mockReturnValue({ id: 's1' });
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  (useRevisionTotals as jest.Mock).mockReturnValue({
    data: { targetUseful: 3.6, usefulWeight: 3.6, scale: 1, yieldMode: 'FORMULATION',
      yieldWeight: 3.6, yieldUnit: 'KG', standardPortion: 150,
      portionUnit: 'G', plannedPortions: 24, leftover: 0, leftoverValue: 0,
      costTotal: 72, costComplete: true, costPerKgUseful: 20,
      costAssignedToPortions: 72, costPerPortion: 3, packagingCost: 0,
      otherCosts: 0, purchaseNeeds: [], missingPrices: [], items: [] },
  });
  (useSubmitRevision as jest.Mock).mockReturnValue({ mutateAsync: mutations.submit, isPending: false });
  (useApproveRevision as jest.Mock).mockReturnValue({ mutateAsync: mutations.approve, isPending: false });
  (useCreateRevision as jest.Mock).mockReturnValue({ mutateAsync: mutations.createRevision, isPending: false });
  (useExportRevisionCsv as jest.Mock).mockReturnValue({ mutateAsync: mutations.exportCsv, isPending: false });
  (useDeactivateTechnicalSheet as jest.Mock).mockReturnValue({ mutate: mutations.deactivate });
});

describe('FichaDetalhePage', () => {
  it('mostra a revisão aprovada somente leitura com criar nova revisão', () => {
    (useTechnicalSheet as jest.Mock).mockReturnValue({ data: sheet(revision('APPROVED')), isLoading: false });
    render(<FichaDetalhePage />);
    expect(screen.getByRole('heading', { name: 'PROT-001' })).toBeInTheDocument();
    expect(screen.getByText('Peito de frango desfiado')).toBeInTheDocument();
    expect(screen.queryByText('Ativa')).not.toBeInTheDocument();
    expect(screen.getByText('Aprovada')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Criar nova revisão' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar rascunho' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar rascunho' })).not.toBeInTheDocument();
  });

  it('em rascunho oferece editar e enviar para revisão', async () => {
    (useTechnicalSheet as jest.Mock).mockReturnValue({ data: sheet(revision('DRAFT')), isLoading: false });
    render(<FichaDetalhePage />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar rascunho' }));
    expect(mockPush).toHaveBeenCalledWith('/fichas/s1/revisoes/r1');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar para revisão' }));
    await waitFor(() => expect(mutations.submit).toHaveBeenCalledWith({ sheetId: 's1', revisionId: 'r1' }));
  });

  it('desabilita o envio enquanto a revisão está sendo enviada', () => {
    (useTechnicalSheet as jest.Mock).mockReturnValue({ data: sheet(revision('DRAFT')), isLoading: false });
    (useSubmitRevision as jest.Mock).mockReturnValue({ mutateAsync: mutations.submit, isPending: true });
    render(<FichaDetalhePage />);
    expect(screen.getByRole('button', { name: 'Enviar para revisão' })).toBeDisabled();
  });

  it('aprova com confirmação', async () => {
    (useTechnicalSheet as jest.Mock).mockReturnValue({
      data: sheet(revision('IN_REVIEW', {
        items: [{ id: 'i1', kind: 'INGREDIENT', ingredientId: 'ing-1', base: 'PC', quantity: 3.6, unit: 'KG', fc: 1.1, fco: 0.72 }],
      })),
      isLoading: false,
    });
    render(<FichaDetalhePage />);
    fireEvent.click(screen.getByRole('button', { name: 'Aprovar' }));
    expect(screen.getByText('Aprovar revisão 1?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar aprovação' }));
    await waitFor(() => expect(mutations.approve).toHaveBeenCalledWith({ sheetId: 's1', revisionId: 'r1' }));
  });

  it('bloqueia aprovação sem itens', () => {
    (useTechnicalSheet as jest.Mock).mockReturnValue({ data: sheet(revision('IN_REVIEW')), isLoading: false });
    render(<FichaDetalhePage />);
    expect(screen.getByRole('button', { name: 'Aprovar' })).toBeDisabled();
    expect(screen.getByText('Adicione ao menos um item para aprovar')).toBeInTheDocument();
  });

  it('mostra a recusa do backend ao aprovar', async () => {
    (useTechnicalSheet as jest.Mock).mockReturnValue({
      data: sheet(revision('IN_REVIEW', {
        items: [{ id: 'i1', kind: 'INGREDIENT', ingredientId: 'ing-1', base: 'PC', quantity: 3.6, unit: 'KG', fc: 1.1, fco: 0.72 }],
      })),
      isLoading: false,
    });
    mutations.approve.mockRejectedValueOnce({
      response: { data: { message: 'Porção padrão deve ser maior que zero' } },
    });
    render(<FichaDetalhePage />);
    fireEvent.click(screen.getByRole('button', { name: 'Aprovar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar aprovação' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Porção padrão deve ser maior que zero'),
    );
  });

  it('cria nova revisão a partir da aprovada e abre o editor', async () => {
    (useTechnicalSheet as jest.Mock).mockReturnValue({ data: sheet(revision('APPROVED')), isLoading: false });
    mutations.createRevision.mockResolvedValueOnce({ id: 'r2' });
    render(<FichaDetalhePage />);
    fireEvent.click(screen.getByRole('button', { name: 'Criar nova revisão' }));
    fireEvent.change(screen.getByLabelText('Motivo da revisão'), { target: { value: 'Ajuste de rendimento' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar revisão' }));
    await waitFor(() =>
      expect(mutations.createRevision).toHaveBeenCalledWith({ sheetId: 's1', changeReason: 'Ajuste de rendimento' }),
    );
    expect(mockPush).toHaveBeenCalledWith('/fichas/s1/revisoes/r2');
  });

  it('exporta CSV com nome do código e da revisão', () => {
    (useTechnicalSheet as jest.Mock).mockReturnValue({ data: sheet(revision('APPROVED')), isLoading: false });
    render(<FichaDetalhePage />);
    fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    expect(mutations.exportCsv).toHaveBeenCalledWith({
      sheetId: 's1', revisionId: 'r1', filename: 'PROT-001-r1.csv',
    });
  });

  it('mostra o histórico de revisões', () => {
    (useTechnicalSheet as jest.Mock).mockReturnValue({
      data: sheet(revision('APPROVED', { changeReason: 'Versão inicial (exemplo dos documentos)' })),
      isLoading: false,
    });
    render(<FichaDetalhePage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Histórico' }));
    expect(screen.getByText('Versão inicial (exemplo dos documentos)')).toBeInTheDocument();
    expect(screen.getByText('v0')).toBeInTheDocument();
  });

  it('mostra ficha não encontrada em 404', () => {
    (useTechnicalSheet as jest.Mock).mockReturnValue({ data: undefined, isLoading: false, isError: true });
    render(<FichaDetalhePage />);
    expect(screen.getByText('Ficha não encontrada')).toBeInTheDocument();
  });


  it('mostra apenas Ficha inativa quando a ficha está inativa', () => {
    const data = sheet(revision('APPROVED'));
    (useTechnicalSheet as jest.Mock).mockReturnValue({
      data: { ...data, isActive: false },
      isLoading: false,
    });
    render(<FichaDetalhePage />);
    expect(screen.getByText('Ficha inativa')).toBeInTheDocument();
    expect(screen.queryByText('Aprovada')).not.toBeInTheDocument();
  });

  it('bloqueia a aprovação quando o rendimento excede o PC dos contribuintes', () => {
    const baseTotals = (useRevisionTotals as jest.Mock)();
    (useRevisionTotals as jest.Mock).mockReturnValue({
      data: { ...baseTotals.data, contributingPcTotal: 3 },
    });
    (useTechnicalSheet as jest.Mock).mockReturnValue({
      data: sheet(
        revision('IN_REVIEW', {
          items: [{ id: 'i1' }],
          yieldWeight: 3.6,
          yieldMode: 'FORMULATION',
        }),
      ),
      isLoading: false,
    });
    render(<FichaDetalhePage />);
    expect(screen.getByText(/excede o total de PC/)).toBeInTheDocument();
    expect(
      screen.getByText('Ajuste o rendimento antes de aprovar'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aprovar' })).toBeDisabled();
  });

  it('avisa mas não bloqueia quando o rendimento fica abaixo do PC', () => {
    const baseTotals = (useRevisionTotals as jest.Mock)();
    (useRevisionTotals as jest.Mock).mockReturnValue({
      data: { ...baseTotals.data, contributingPcTotal: 3 },
    });
    (useTechnicalSheet as jest.Mock).mockReturnValue({
      data: sheet(
        revision('IN_REVIEW', {
          items: [{ id: 'i1' }],
          yieldWeight: 2.5,
          yieldMode: 'FORMULATION',
        }),
      ),
      isLoading: false,
    });
    render(<FichaDetalhePage />);
    expect(screen.getByText(/menor que o total de PC/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aprovar' })).toBeEnabled();
  });
});
