import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ClosePeriodDialog from './close-period-dialog';
import { useClosePeriod, usePreviewPeriod } from '@/hooks/use-cmv';
import { makePeriod, makePreview } from '../test-fixtures';

jest.mock('@/hooks/use-cmv', () => ({
  usePreviewPeriod: jest.fn(),
  useClosePeriod: jest.fn(),
}));

const mockPreview = jest.fn();
const mockClose = jest.fn();
const onOpenChange = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockPreview.mockResolvedValue(makePreview());
  mockClose.mockResolvedValue(makePeriod({ status: 'CLOSED' }));
  (usePreviewPeriod as jest.Mock).mockReturnValue({
    mutateAsync: mockPreview,
    isPending: false,
  });
  (useClosePeriod as jest.Mock).mockReturnValue({
    mutateAsync: mockClose,
    isPending: false,
  });
});

describe('ClosePeriodDialog', () => {
  it('busca prévia ao abrir e mostra cobertura, abertura, totais e avisos', async () => {
    render(
      <ClosePeriodDialog
        open
        period={makePeriod()}
        onOpenChange={onOpenChange}
      />,
    );

    await waitFor(() => expect(mockPreview).toHaveBeenCalledWith('p1'));
    expect(await screen.findByText('Prévia do fechamento')).toBeInTheDocument();

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByTestId('preview-coverage')).toHaveTextContent(
      '4',
    );
    expect(within(dialog).getByTestId('preview-coverage')).toHaveTextContent(
      '100%',
    );
    expect(within(dialog).getByTestId('preview-opening')).toHaveTextContent(
      'Contagem inicial',
    );
    expect(within(dialog).getByTestId('preview-totals')).toHaveTextContent(
      'R$ 2.000,00',
    );
    expect(within(dialog).getByTestId('preview-totals')).toHaveTextContent(
      'R$ 600,00',
    );
    expect(within(dialog).getByTestId('preview-warnings')).toHaveTextContent(
      'Vendas anteriores à migração',
    );
    expect(within(dialog).getByTestId('preview-warnings')).toHaveTextContent(
      'Saldo estimado',
    );
  });

  it('lista itens pendentes da cobertura e bloqueia confirmação quando há bloqueios', async () => {
    mockPreview.mockResolvedValue(
      makePreview({
        coverage: {
          required: 4,
          counted: 2,
          estimatedItems: 1,
          missing: [{ itemId: 'i-leite', name: 'Leite' }],
          pending: [
            { itemId: 'i-arroz', name: 'Arroz', reason: 'sem custo teórico' },
          ],
          estimated: [{ itemId: 'i-sal', name: 'Sal' }],
          percent: 50,
        },
        blockers: {
          canClose: false,
          missingCoverage: [{ itemId: 'i-leite', name: 'Leite' }],
          pending: [
            { itemId: 'i-arroz', name: 'Arroz', reason: 'sem custo teórico' },
          ],
          openCounts: [{ id: 'c1', name: 'Contagem aberta' }],
          openingIssue: 'Contagem inicial validada obrigatória',
        },
      }),
    );

    render(
      <ClosePeriodDialog
        open
        period={makePeriod()}
        onOpenChange={onOpenChange}
      />,
    );

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(mockPreview).toHaveBeenCalledWith('p1'));

    expect(within(dialog).getByTestId('preview-blockers')).toHaveTextContent(
      'Leite',
    );
    expect(within(dialog).getByTestId('preview-blockers')).toHaveTextContent(
      'Arroz',
    );
    expect(within(dialog).getByTestId('preview-blockers')).toHaveTextContent(
      'sem custo teórico',
    );
    expect(within(dialog).getByTestId('preview-blockers')).toHaveTextContent(
      'Contagem aberta',
    );
    expect(within(dialog).getByTestId('preview-blockers')).toHaveTextContent(
      'Contagem inicial validada obrigatória',
    );
    expect(
      within(dialog).getByRole('button', { name: 'Confirmar fechamento' }),
    ).toBeDisabled();
    expect(mockClose).not.toHaveBeenCalled();
  });

  it('exige abertura zero quando a abertura não é válida e envia openingZero', async () => {
    const user = userEvent.setup();
    mockPreview.mockResolvedValue(
      makePreview({
        opening: { valid: false, source: null },
        blockers: {
          canClose: false,
          missingCoverage: [],
          pending: [],
          openCounts: [],
          openingIssue:
            'Contagem inicial validada na data de início é obrigatória, ou informe openingZero',
        },
      }),
    );
    mockClose.mockResolvedValue(makePeriod({ status: 'CLOSED' }));

    render(
      <ClosePeriodDialog
        open
        period={makePeriod()}
        onOpenChange={onOpenChange}
      />,
    );

    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByText(/informe openingZero/)).toBeInTheDocument(),
    );
    const confirm = within(dialog).getByRole('button', {
      name: 'Confirmar fechamento',
    });
    expect(confirm).toBeDisabled();

    await user.click(within(dialog).getByLabelText('Abertura zero'));
    expect(
      within(dialog).getByText(/estoque inicial será considerado zero/i),
    ).toBeInTheDocument();
    expect(confirm).toBeEnabled();

    await user.click(confirm);
    await waitFor(() =>
      expect(mockClose).toHaveBeenCalledWith({ id: 'p1', openingZero: true }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('fecha período válido e fecha o diálogo ao concluir', async () => {
    const user = userEvent.setup();
    render(
      <ClosePeriodDialog
        open
        period={makePeriod()}
        onOpenChange={onOpenChange}
      />,
    );
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(mockPreview).toHaveBeenCalledWith('p1'));
    expect(within(dialog).queryByLabelText('Abertura zero')).not.toBeInTheDocument();
    const confirm = await within(dialog).findByRole('button', {
      name: 'Confirmar fechamento',
    });
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(confirm);
    await waitFor(() => expect(mockClose).toHaveBeenCalledWith({ id: 'p1' }));
    expect(mockClose.mock.calls[0][0]).not.toHaveProperty('openingZero');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('não exibe Abertura zero quando a abertura já é válida', async () => {
    mockPreview.mockResolvedValue(
      makePreview({ opening: { valid: true, source: 'PREVIOUS_CLOSED' } }),
    );
    render(
      <ClosePeriodDialog
        open
        period={makePeriod()}
        onOpenChange={onOpenChange}
      />,
    );
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByText(/Abertura encadeada/)).toBeInTheDocument(),
    );
    expect(within(dialog).queryByLabelText('Abertura zero')).not.toBeInTheDocument();
    expect(
      within(dialog).queryByText(/estoque inicial será considerado zero/i),
    ).not.toBeInTheDocument();
  });

  it('exibe erro 409 inline mantendo o diálogo aberto', async () => {
    const user = userEvent.setup();
    mockClose.mockRejectedValue({
      response: {
        status: 409,
        data: {
          message:
            'Cobertura incompleta: contagem validada ausente para Leite',
        },
      },
    });
    render(
      <ClosePeriodDialog
        open
        period={makePeriod()}
        onOpenChange={onOpenChange}
      />,
    );
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(mockPreview).toHaveBeenCalledWith('p1'));
    const confirm = await within(dialog).findByRole('button', {
      name: 'Confirmar fechamento',
    });
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(confirm);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Cobertura incompleta: contagem validada ausente para Leite',
    );
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(mockClose).toHaveBeenCalledTimes(1);
  });

  it('refaz a prévia após erro 409 mantendo o erro visível e atualizando bloqueios', async () => {
    const user = userEvent.setup();
    mockClose.mockRejectedValue({
      response: {
        status: 409,
        data: {
          message: 'Cobertura incompleta: contagem validada ausente para Leite',
        },
      },
    });
    mockPreview
      .mockResolvedValueOnce(makePreview())
      .mockResolvedValueOnce(
        makePreview({
          coverage: {
            required: 4,
            counted: 3,
            estimatedItems: 0,
            missing: [{ itemId: 'i-leite', name: 'Leite' }],
            pending: [],
            estimated: [],
            percent: 75,
          },
          blockers: {
            canClose: false,
            missingCoverage: [{ itemId: 'i-leite', name: 'Leite' }],
            pending: [],
            openCounts: [],
          },
        }),
      );
    render(
      <ClosePeriodDialog
        open
        period={makePeriod()}
        onOpenChange={onOpenChange}
      />,
    );
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(
        within(dialog).getByRole('button', { name: 'Confirmar fechamento' }),
      ).toBeEnabled(),
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar fechamento' }),
    );

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Cobertura incompleta: contagem validada ausente para Leite',
    );
    await waitFor(() => expect(mockPreview).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(within(dialog).getByTestId('preview-blockers')).toHaveTextContent(
        'Leite',
      ),
    );
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Cobertura incompleta: contagem validada ausente para Leite',
    );
    expect(
      within(dialog).getByRole('button', { name: 'Confirmar fechamento' }),
    ).toBeDisabled();
  });

  it('mostra erro da prévia sem liberar confirmação', async () => {
    mockPreview.mockRejectedValue({
      response: {
        status: 409,
        data: { message: 'Período já fechado' },
      },
    });
    render(
      <ClosePeriodDialog
        open
        period={makePeriod()}
        onOpenChange={onOpenChange}
      />,
    );
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Período já fechado',
    );
    expect(
      within(dialog).getByRole('button', { name: 'Confirmar fechamento' }),
    ).toBeDisabled();
  });
});
