import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import DesvioDetalhePage from './page';
import { useDeviation, useTransitionDeviation } from '@/hooks/use-deviations';
import { useParams } from 'next/navigation';
import { formatDateTime } from '@/lib/datetime';
import type { DeviationDetail } from '@/types/deviation';

jest.mock('@/hooks/use-deviations', () => ({
  useDeviation: jest.fn(),
  useTransitionDeviation: jest.fn(),
  useGenerateDeviationMovement: jest.fn(() => ({
    mutateAsync: jest.fn(),
    isPending: false,
  })),
}));

jest.mock('next/navigation', () => ({ useParams: jest.fn() }));

jest.mock('./components/deviation-dialogs', () => ({
  ContainDialog: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="conter" /> : null,
  TreatmentDialog: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="tratar" /> : null,
  VerificationDialog: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="verificar" /> : null,
  CloseDeviationDialog: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="encerrar" /> : null,
  ReopenDialog: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="reabrir" /> : null,
}));

const mockRefetch = jest.fn();
const mockAdvance = jest.fn();

const detail: DeviationDetail = {
  id: 'dev-1',
  code: 'DV-2026-0001',
  status: 'CLOSED',
  severity: 'HIGH',
  requirement: 'Temperatura da câmara',
  responsible: 'João',
  dueAt: '2026-12-20T10:00:00.000Z',
  newDueAt: null,
  openedAt: '2026-12-10T08:00:00.000Z',
  orderId: 'order-1',
  order: { id: 'order-1', code: 'LOTE-1' },
  ingredientId: null,
  ingredient: null,
  originStep: 'Cocção',
  impactedQuantity: 5,
  impactedUnit: 'KG',
  description: 'Desvio de temperatura na câmara',
  containment: 'Produto isolado',
  cause: 'Falha no termostato',
  correctiveAction: 'Substituir o termostato',
  disposition: 'Descartado',
  verificationMethod: 'Análise sensorial',
  verificationResult: 'Temperatura estabilizada',
  verificationPassed: true,
  evidence: 'foto-evidencias.png',
  verifiedBy: 'Maria',
  verifiedAt: '2026-12-13T10:00:00.000Z',
  closedAt: '2026-12-14T09:00:00.000Z',
  reopenedAt: null,
  version: 7,
  createdBy: 'u1',
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-14T09:00:00.000Z',
  events: [
    {
      id: 'e1',
      fromStatus: null,
      toStatus: 'OPEN',
      userId: 'u1',
      userName: 'João',
      at: '2026-12-10T08:00:00.000Z',
      notes: null,
    },
    {
      id: 'e2',
      fromStatus: 'OPEN',
      toStatus: 'CLOSED',
      userId: 'u2',
      userName: 'Maria',
      at: '2026-12-14T09:00:00.000Z',
      notes: 'Encerrado após verificação',
    },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  (useParams as jest.Mock).mockReturnValue({ id: 'dev-1' });
  (useDeviation as jest.Mock).mockReturnValue({
    data: detail,
    isLoading: false,
    refetch: mockRefetch,
  });
  (useTransitionDeviation as jest.Mock).mockReturnValue({
    mutateAsync: mockAdvance,
    isPending: false,
  });
});

describe('DesvioDetalhePage', () => {
  it('mostra cabeçalho, campos das etapas e linha do tempo', () => {
    render(<DesvioDetalhePage />);
    expect(screen.getByText('DV-2026-0001')).toBeInTheDocument();
    expect(screen.getByText('Produto isolado')).toBeInTheDocument();
    expect(screen.getByText('Falha no termostato')).toBeInTheDocument();
    expect(screen.getByText('Aberto')).toBeInTheDocument();
    expect(screen.getByText('Encerrado')).toBeInTheDocument();
  });

  it('mostra Verificação quando há dados e omite Reabertura sem reabertura', () => {
    render(<DesvioDetalhePage />);
    expect(
      screen.getByRole('heading', { name: 'Verificação' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Reabertura' }),
    ).not.toBeInTheDocument();
  });

  it('omite Verificação e Reabertura em desvio recém-aberto', () => {
    (useDeviation as jest.Mock).mockReturnValue({
      data: {
        ...detail,
        status: 'OPEN',
        verificationMethod: null,
        verificationResult: null,
        verificationPassed: null,
        evidence: null,
        verifiedBy: null,
        verifiedAt: null,
        closedAt: null,
        reopenedAt: null,
        newDueAt: null,
      },
      isLoading: false,
      refetch: mockRefetch,
    });
    render(<DesvioDetalhePage />);
    expect(
      screen.queryByRole('heading', { name: 'Verificação' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Reabertura' }),
    ).not.toBeInTheDocument();
  });

  it('mostra Reabertura quando o desvio foi reaberto', () => {
    (useDeviation as jest.Mock).mockReturnValue({
      data: {
        ...detail,
        status: 'IN_TREATMENT',
        reopenedAt: '2026-12-12T10:00:00.000Z',
        newDueAt: '2026-12-30T10:00:00.000Z',
        closedAt: null,
      },
      isLoading: false,
      refetch: mockRefetch,
    });
    render(<DesvioDetalhePage />);
    expect(
      screen.getByRole('heading', { name: 'Reabertura' }),
    ).toBeInTheDocument();
  });

  it('mostra ações do estado atual', () => {
    (useDeviation as jest.Mock).mockReturnValue({
      data: { ...detail, status: 'IN_TREATMENT' },
      isLoading: false,
      refetch: mockRefetch,
    });
    const { unmount } = render(<DesvioDetalhePage />);
    expect(
      screen.getByRole('button', { name: 'Revisar tratamento' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Enviar para verificação' }),
    ).toBeInTheDocument();
    unmount();

    (useDeviation as jest.Mock).mockReturnValue({
      data: { ...detail, status: 'IN_VERIFICATION' },
      isLoading: false,
      refetch: mockRefetch,
    });
    render(<DesvioDetalhePage />);
    expect(
      screen.getByRole('button', { name: 'Verificar' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Encerrar' }),
    ).toBeInTheDocument();
    unmount();

    (useDeviation as jest.Mock).mockReturnValue({
      data: { ...detail, status: 'CLOSED' },
      isLoading: false,
      refetch: mockRefetch,
    });
    render(<DesvioDetalhePage />);
    expect(
      screen.getByRole('button', { name: 'Reabrir' }),
    ).toBeInTheDocument();
  });

  it('avisa que a verificação anterior à reabertura não encerra', () => {
    (useDeviation as jest.Mock).mockReturnValue({
      data: {
        ...detail,
        status: 'IN_TREATMENT',
        verificationPassed: true,
        verifiedAt: '2026-12-11T10:00:00.000Z',
        reopenedAt: '2026-12-12T10:00:00.000Z',
        closedAt: null,
      },
      isLoading: false,
      refetch: mockRefetch,
    });
    render(<DesvioDetalhePage />);
    expect(
      screen.getByText(/verificação anterior à reabertura/i),
    ).toBeInTheDocument();
  });

  it('usa o prazo efetivo no cabeçalho', () => {
    (useDeviation as jest.Mock).mockReturnValue({
      data: {
        ...detail,
        status: 'OPEN',
        dueAt: '2020-01-01T00:00:00.000Z',
        newDueAt: '2099-01-02T12:00:00.000Z',
        reopenedAt: null,
      },
      isLoading: false,
      refetch: mockRefetch,
    });
    render(<DesvioDetalhePage />);
    // O prazo efetivo (newDueAt) é exibido e o prazo original vencido não.
    expect(
      screen.getAllByText(formatDateTime('2099-01-02T12:00:00.000Z')).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(formatDateTime('2020-01-01T00:00:00.000Z')),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Atrasado')).not.toBeInTheDocument();
  });

  it('envia para verificação e recarrega o detalhe em 409', async () => {
    (useDeviation as jest.Mock).mockReturnValue({
      data: { ...detail, status: 'IN_TREATMENT' },
      isLoading: false,
      refetch: mockRefetch,
    });
    mockAdvance.mockRejectedValue({
      response: {
        data: { message: 'Desvio alterado por outro usuário' },
        status: 409,
      },
    });
    const user = userEvent.setup();
    render(<DesvioDetalhePage />);
    await user.click(
      screen.getByRole('button', { name: 'Enviar para verificação' }),
    );
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Desvio alterado por outro usuário',
    );
    expect(mockAdvance).toHaveBeenCalledWith({
      id: 'dev-1',
      action: 'verify',
      version: detail.version,
    });
    expect(mockRefetch).toHaveBeenCalled();
  });
});
