import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CmvPage from './page';
import { useAuth } from '@/contexts/auth-context';
import {
  useClosePeriod,
  useCmvDaily,
  useCmvPeriod,
  useCmvPeriods,
  useCmvSummary,
  useEnsurePeriod,
  usePreviewPeriod,
  useReopenPeriod,
  useSalesComposition,
} from '@/hooks/use-cmv';
import {
  makeDailyDay,
  makePeriod,
  makePeriodDetail,
  makePreview,
  makeSnapshot,
  makeSummaryResponse,
} from './test-fixtures';

jest.mock('@/contexts/auth-context', () => ({ useAuth: jest.fn() }));
jest.mock('@/hooks/use-cmv', () => ({
  useCmvSummary: jest.fn(),
  useCmvDaily: jest.fn(),
  useSalesComposition: jest.fn(),
  useCmvPeriods: jest.fn(),
  useCmvPeriod: jest.fn(),
  useEnsurePeriod: jest.fn(),
  usePreviewPeriod: jest.fn(),
  useClosePeriod: jest.fn(),
  useReopenPeriod: jest.fn(),
}));

const mockEnsure = jest.fn();
const mockPreview = jest.fn();
const mockClose = jest.fn();
const mockReopen = jest.fn();

const setupMocks = () => {
  (useCmvSummary as jest.Mock).mockReturnValue({
    data: makeSummaryResponse(),
    isLoading: false,
    isError: false,
  });
  (useCmvDaily as jest.Mock).mockReturnValue({
    data: [makeDailyDay()],
    isLoading: false,
    isError: false,
  });
  (useSalesComposition as jest.Mock).mockReturnValue({
    data: [],
    isLoading: false,
  });
  (useCmvPeriods as jest.Mock).mockReturnValue({
    data: [makePeriod()],
    isLoading: false,
    isError: false,
  });
  (useCmvPeriod as jest.Mock).mockReturnValue({
    data: makePeriodDetail(),
    isLoading: false,
  });
  (useEnsurePeriod as jest.Mock).mockReturnValue({
    mutateAsync: mockEnsure,
    isPending: false,
  });
  (usePreviewPeriod as jest.Mock).mockReturnValue({
    mutateAsync: mockPreview,
    isPending: false,
  });
  (useClosePeriod as jest.Mock).mockReturnValue({
    mutateAsync: mockClose,
    isPending: false,
  });
  (useReopenPeriod as jest.Mock).mockReturnValue({
    mutateAsync: mockReopen,
    isPending: false,
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  (useAuth as jest.Mock).mockReturnValue({
    user: { userId: 'u1', restaurantId: 'r1', role: 'ADMIN', name: 'Admin' },
    isInitializing: false,
    isReady: true,
  });
  mockEnsure.mockResolvedValue(makePeriod({ id: 'p-new', status: 'OPEN' }));
  mockPreview.mockResolvedValue(makePreview());
  mockClose.mockResolvedValue(makePeriod({ status: 'CLOSED' }));
  mockReopen.mockResolvedValue(makePeriod({ status: 'REOPENED' }));
  setupMocks();
});

describe('CmvPage', () => {
  it('renderiza cards a partir do summary com fonte ao vivo, cobertura e avisos', () => {
    render(<CmvPage />);

    expect(screen.getByRole('heading', { name: 'CMV' })).toBeInTheDocument();
    expect(screen.getByTestId('summary-cmv-teorico')).toHaveTextContent(
      'R$ 520,00',
    );
    expect(screen.getByTestId('summary-cmv-efetivo')).toHaveTextContent(
      'R$ 600,00',
    );
    expect(screen.getByTestId('summary-consumo-apurado')).toHaveTextContent(
      'R$ 1.000,00',
    );
    expect(screen.getByTestId('summary-desvio-cmv')).toHaveTextContent(
      'R$ 300,00',
    );
    expect(screen.getByTestId('summary-desvio-teorico')).toHaveTextContent(
      'R$ 80,00',
    );
    expect(screen.getByTestId('summary-vendas-liquidas')).toHaveTextContent(
      'R$ 2.000,00',
    );
    expect(screen.getByTestId('summary-margem-bruta')).toHaveTextContent(
      'R$ 1.400,00',
    );
    expect(screen.getByTestId('summary-margem-bruta')).toHaveTextContent(
      '70,0%',
    );
    expect(screen.getByTestId('summary-coverage')).toHaveTextContent(
      '3 de 4',
    );
    expect(screen.getByTestId('summary-coverage')).toHaveTextContent('75%');
    expect(screen.getByTestId('summary-warnings')).toHaveTextContent('2');
    expect(screen.getByTestId('cmv-source-badge')).toHaveTextContent(
      'Ao vivo (LIVE)',
    );
  });

  it('exibe badge de snapshot congelado quando a origem é SNAPSHOT', () => {
    (useCmvSummary as jest.Mock).mockReturnValue({
      data: makeSummaryResponse({ source: 'SNAPSHOT', status: 'CLOSED' }),
      isLoading: false,
      isError: false,
    });
    render(<CmvPage />);
    expect(screen.getByTestId('cmv-source-badge')).toHaveTextContent(
      'Congelado (SNAPSHOT)',
    );
  });

  it('seletor troca período e recalcula summary/daily; groupBy altera a consulta diária', async () => {
    const user = userEvent.setup();
    render(<CmvPage />);

    expect(useCmvSummary).toHaveBeenCalledWith(
      expect.objectContaining({
        from: expect.stringMatching(/^\d{4}-\d{2}-01$/),
        to: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }),
    );
    expect(useCmvDaily).toHaveBeenCalledWith(
      expect.objectContaining({ groupBy: 'item' }),
    );

    await user.click(screen.getByRole('button', { name: 'Diário' }));
    fireEvent.change(screen.getByLabelText('Data'), {
      target: { value: '2026-12-15' },
    });
    await waitFor(() =>
      expect(useCmvSummary).toHaveBeenLastCalledWith({
        from: '2026-12-15',
        to: '2026-12-15',
      }),
    );
    expect(useCmvDaily).toHaveBeenLastCalledWith({
      from: '2026-12-15',
      to: '2026-12-15',
      groupBy: 'item',
    });
    expect(screen.getByTestId('cmv-range-label')).toHaveTextContent(
      '15/12/2026 a 15/12/2026',
    );

    await user.click(screen.getByRole('button', { name: 'Semanal' }));
    fireEvent.change(screen.getByLabelText('Data de referência'), {
      target: { value: '2026-12-29' },
    });
    await waitFor(() =>
      expect(useCmvDaily).toHaveBeenLastCalledWith({
        from: '2026-12-28',
        to: '2027-01-03',
        groupBy: 'item',
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Mensal' }));
    fireEvent.change(screen.getByLabelText('Mês'), {
      target: { value: '2026-11' },
    });
    await waitFor(() =>
      expect(useCmvSummary).toHaveBeenLastCalledWith({
        from: '2026-11-01',
        to: '2026-11-30',
      }),
    );

    await user.click(
      screen.getByRole('button', { name: 'Intervalo personalizado' }),
    );
    fireEvent.change(screen.getByLabelText('De'), {
      target: { value: '2026-12-05' },
    });
    fireEvent.change(screen.getByLabelText('Até'), {
      target: { value: '2026-12-12' },
    });
    await waitFor(() =>
      expect(useCmvDaily).toHaveBeenLastCalledWith({
        from: '2026-12-05',
        to: '2026-12-12',
        groupBy: 'item',
      }),
    );

    await user.selectOptions(
      screen.getByLabelText('Agrupar por'),
      'category',
    );
    await waitFor(() =>
      expect(useCmvDaily).toHaveBeenLastCalledWith({
        from: '2026-12-05',
        to: '2026-12-12',
        groupBy: 'category',
      }),
    );
    await user.selectOptions(screen.getByLabelText('Agrupar por'), 'channel');
    await waitFor(() =>
      expect(useCmvDaily).toHaveBeenLastCalledWith({
        from: '2026-12-05',
        to: '2026-12-12',
        groupBy: 'channel',
      }),
    );
  });

  it('mostra visão diária com valores do backend e breakdown agrupado', () => {
    (useCmvDaily as jest.Mock).mockReturnValue({
      data: [
        makeDailyDay(),
        makeDailyDay({
          date: '2026-12-02',
          source: 'SNAPSHOT',
          periodId: 'p1',
          periodType: 'MONTHLY',
          snapshotVersion: 2,
          salesNet: 750,
          breakdown: [
            {
              channel: 'MESA',
              label: 'MESA',
              quantity: 3,
              salesNet: 750,
              cmvTeorico: 200,
              cmvEfetivoVendas: 250,
              losses: 0,
              waste: 0,
              internalConsumption: 0,
              abnormalLoss: 0,
              adjustments: 0,
            },
          ],
        }),
      ],
      isLoading: false,
      isError: false,
    });
    render(<CmvPage />);

    const day1 = screen.getByTestId('day-2026-12-01');
    expect(day1).toHaveTextContent('01/12/2026');
    expect(day1).toHaveTextContent('R$ 2.000,00');
    expect(day1).toHaveTextContent('R$ 520,00');
    expect(day1).toHaveTextContent('R$ 600,00');
    expect(day1).toHaveTextContent('Frango');
    expect(day1).toHaveTextContent('Ao vivo');

    const day2 = screen.getByTestId('day-2026-12-02');
    expect(day2).toHaveTextContent('Congelado v2');
    expect(day2).toHaveTextContent('R$ 750,00');
    expect(day2).toHaveTextContent('Mesa');
  });

  it('lista períodos com status e tipo, e cria/garante período selecionando-o', async () => {
    const user = userEvent.setup();
    (useCmvPeriods as jest.Mock).mockReturnValue({
      data: [
        makePeriod({ id: 'p1', status: 'OPEN' }),
        makePeriod({
          id: 'p2',
          type: 'WEEKLY',
          periodKey: '2026-W52',
          status: 'CLOSED',
          version: 1,
          latestSnapshot: makeSnapshot(1),
        }),
        makePeriod({
          id: 'p3',
          periodKey: '2026-11',
          status: 'REOPENED',
          version: 1,
          latestSnapshot: makeSnapshot(1),
        }),
      ],
      isLoading: false,
      isError: false,
    });
    render(<CmvPage />);

    const p1 = screen.getByTestId('period-p1');
    expect(p1).toHaveTextContent('Mensal');
    expect(p1).toHaveTextContent('Aberto');
    expect(p1).toHaveTextContent('2026-12');
    const p2 = screen.getByTestId('period-p2');
    expect(p2).toHaveTextContent('Semanal');
    expect(p2).toHaveTextContent('Fechado');
    expect(p2).toHaveTextContent('2026-W52');
    const p3 = screen.getByTestId('period-p3');
    expect(p3).toHaveTextContent('Reaberto');
    expect(p3).toHaveTextContent('v1');

    await user.click(within(p2).getByRole('button', { name: 'Selecionar' }));
    await waitFor(() => expect(useCmvPeriod).toHaveBeenLastCalledWith('p2'));

    await user.selectOptions(
      screen.getByLabelText('Tipo do período'),
      'WEEKLY',
    );
    fireEvent.change(screen.getByLabelText('Data do período'), {
      target: { value: '2026-12-15' },
    });
    await user.click(screen.getByRole('button', { name: 'Criar período' }));
    await waitFor(() =>
      expect(mockEnsure).toHaveBeenCalledWith({
        type: 'WEEKLY',
        date: '2026-12-15',
      }),
    );
    await waitFor(() =>
      expect(useCmvPeriod).toHaveBeenLastCalledWith('p-new'),
    );
  });

  it('mostra erro do backend ao criar período', async () => {
    const user = userEvent.setup();
    mockEnsure.mockRejectedValue({
      response: { status: 400, data: { message: 'Data inválida' } },
    });
    render(<CmvPage />);
    await user.click(screen.getByRole('button', { name: 'Criar período' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Data inválida');
  });

  it('fechar período abre prévia e bloqueia confirmação sem cobertura', async () => {
    const user = userEvent.setup();
    mockPreview.mockResolvedValue(
      makePreview({
        coverage: {
          required: 4,
          counted: 2,
          estimatedItems: 0,
          missing: [{ itemId: 'i-leite', name: 'Leite' }],
          pending: [],
          estimated: [],
          percent: 50,
        },
        blockers: {
          canClose: false,
          missingCoverage: [{ itemId: 'i-leite', name: 'Leite' }],
          pending: [],
          openCounts: [],
        },
      }),
    );
    render(<CmvPage />);

    await user.click(screen.getByRole('button', { name: 'Fechar período' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(mockPreview).toHaveBeenCalledWith('p1'));
    await waitFor(() =>
      expect(within(dialog).getByTestId('preview-blockers')).toHaveTextContent(
        'Leite',
      ),
    );
    expect(
      within(dialog).getByRole('button', { name: 'Confirmar fechamento' }),
    ).toBeDisabled();
    expect(mockClose).not.toHaveBeenCalled();
  });

  it('fecha período após prévia válida', async () => {
    const user = userEvent.setup();
    render(<CmvPage />);

    await user.click(screen.getByRole('button', { name: 'Fechar período' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(mockPreview).toHaveBeenCalledWith('p1'));
    const confirm = await within(dialog).findByRole('button', {
      name: 'Confirmar fechamento',
    });
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(confirm);

    await waitFor(() => expect(mockClose).toHaveBeenCalledWith({ id: 'p1' }));
  });

  it('ADMIN vê Reabrir período em período CLOSED, exige motivo e envia reopen', async () => {
    const user = userEvent.setup();
    const closed = makePeriod({
      status: 'CLOSED',
      version: 1,
      latestSnapshot: makeSnapshot(1),
    });
    (useCmvPeriods as jest.Mock).mockReturnValue({
      data: [closed],
      isLoading: false,
      isError: false,
    });
    (useCmvPeriod as jest.Mock).mockReturnValue({
      data: makePeriodDetail({
        status: 'CLOSED',
        version: 1,
        snapshots: [makeSnapshot(1)],
      }),
      isLoading: false,
    });
    render(<CmvPage />);

    expect(
      screen.queryByRole('button', { name: 'Fechar período' }),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('snapshot-classes')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reabrir período' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar reabertura' }),
    );
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Informe o motivo da reabertura',
    );
    expect(mockReopen).not.toHaveBeenCalled();

    await user.type(
      within(dialog).getByLabelText('Motivo da reabertura'),
      'Contagem incorreta',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar reabertura' }),
    );
    await waitFor(() =>
      expect(mockReopen).toHaveBeenCalledWith({
        id: 'p1',
        reason: 'Contagem incorreta',
      }),
    );
  });

  it('CHEF vê Fechar período mas não vê Reabrir período', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { userId: 'u2', restaurantId: 'r1', role: 'CHEF', name: 'Chef' },
      isInitializing: false,
      isReady: true,
    });
    render(<CmvPage />);
    expect(
      screen.getByRole('button', { name: 'Fechar período' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Reabrir período' }),
    ).not.toBeInTheDocument();
  });

  it('restrito a ADMIN/CHEF: CASHIER e COOK não buscam dados', () => {
    for (const role of ['CASHIER', 'COOK']) {
      jest.clearAllMocks();
      (useAuth as jest.Mock).mockReturnValue({
        user: { userId: 'u3', restaurantId: 'r1', role, name: role },
        isInitializing: false,
        isReady: true,
      });
      const { unmount } = render(<CmvPage />);
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Acesso restrito ao CMV',
      );
      expect(useCmvSummary).not.toHaveBeenCalled();
      expect(useCmvDaily).not.toHaveBeenCalled();
      expect(useCmvPeriods).not.toHaveBeenCalled();
      unmount();
    }
  });

  it('mostra carregamento durante inicialização da autenticação sem consultar', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isInitializing: true,
      isReady: false,
    });
    render(<CmvPage />);
    expect(screen.getByText('Carregando...')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(useCmvSummary).not.toHaveBeenCalled();
  });

  it('trata vendas canceladas excluídas conforme resultado do backend', () => {
    (useCmvSummary as jest.Mock).mockReturnValue({
      data: makeSummaryResponse({
        salesNet: 1500,
        cmvEfetivo: 450,
        grossMarginValue: 900,
        grossMarginPct: 60,
      }),
      isLoading: false,
      isError: false,
    });
    (useCmvDaily as jest.Mock).mockReturnValue({
      data: [
        makeDailyDay({
          salesNet: 1500,
          breakdown: [
            {
              itemId: 'item-frango',
              label: 'Frango',
              quantity: 10,
              salesNet: 1500,
              cmvTeorico: 300,
              cmvEfetivoVendas: 450,
              losses: 0,
              waste: 0,
              internalConsumption: 0,
              abnormalLoss: 0,
              adjustments: 0,
            },
          ],
        }),
      ],
      isLoading: false,
      isError: false,
    });
    (useSalesComposition as jest.Mock).mockReturnValue({
      data: [
        {
          itemId: 'item-frango',
          name: 'Frango',
          categoryId: 'cat-1',
          categoryName: 'Carnes',
          quantity: 10,
          salesNet: 1500,
          cmvTeorico: 300,
          cmvEfetivoVendas: 450,
          marginValue: 1050,
          marginPct: 70,
        },
      ],
      isLoading: false,
      isError: false,
    });

    render(<CmvPage />);

    expect(screen.getByTestId('summary-vendas-liquidas')).toHaveTextContent(
      'R$ 1.500,00',
    );
    expect(screen.getByTestId('summary-margem-bruta')).toHaveTextContent(
      'R$ 900,00 (60,0%)',
    );
    const day = screen.getByTestId('day-2026-12-01');
    expect(day).toHaveTextContent('R$ 1.500,00');
    expect(day).not.toHaveTextContent('R$ 2.000,00');
    const composition = screen.getByTestId('sales-composition');
    expect(within(composition).getByText('Frango')).toBeInTheDocument();
    expect(within(composition).getAllByRole('row')).toHaveLength(2);
    expect(within(composition).queryByText(/Cancelado/)).not.toBeInTheDocument();
    expect(within(composition).queryByText(/R\$ 2\.000,00/)).not.toBeInTheDocument();
  });

  it('mostra dia sem breakdown com mensagem própria mantendo os totais do dia', () => {
    (useCmvDaily as jest.Mock).mockReturnValue({
      data: [
        makeDailyDay({
          date: '2026-12-03',
          salesNet: 0,
          cmvTeorico: 0,
          cmvEfetivoVendas: 0,
          breakdown: [],
        }),
      ],
      isLoading: false,
      isError: false,
    });
    render(<CmvPage />);
    const day = screen.getByTestId('day-2026-12-03');
    expect(day).toHaveTextContent('03/12/2026');
    expect(day).toHaveTextContent(
      'Sem movimentações detalhadas neste dia.',
    );
    expect(day).toHaveTextContent('Vendas líquidas: R$ 0,00');
  });

  it('suprime consultas quando o intervalo personalizado está invertido', async () => {
    const user = userEvent.setup();
    render(<CmvPage />);
    await user.click(
      screen.getByRole('button', { name: 'Intervalo personalizado' }),
    );
    fireEvent.change(screen.getByLabelText('Até'), {
      target: { value: '2026-12-05' },
    });
    fireEvent.change(screen.getByLabelText('De'), {
      target: { value: '2026-12-20' },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A data inicial deve ser anterior ou igual à data final',
    );
    await waitFor(() =>
      expect(useCmvSummary).toHaveBeenLastCalledWith({ from: '', to: '' }),
    );
    expect(useCmvDaily).toHaveBeenLastCalledWith({
      from: '',
      to: '',
      groupBy: 'item',
    });
  });

  it('mostra erros das consultas de composição de vendas e detalhe do período sem estados vazios falsos', () => {
    (useSalesComposition as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    });
    (useCmvPeriod as jest.Mock).mockReturnValue({
      data: makePeriodDetail(),
      isLoading: false,
      isError: true,
    });
    render(<CmvPage />);
    expect(
      screen.getByText('Não foi possível carregar a composição de vendas.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Não foi possível carregar o detalhe do período.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Sem vendas no período selecionado.'),
    ).not.toBeInTheDocument();
  });
});
