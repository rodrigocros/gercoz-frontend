import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import {
  ContainDialog,
  TreatmentDialog,
  VerificationDialog,
  CloseDeviationDialog,
  ReopenDialog,
} from './deviation-dialogs';
import {
  useTransitionDeviation,
  useVerifyDeviation,
  useCloseDeviation,
} from '@/hooks/use-deviations';
import { dateTimeLocalToIso } from '@/lib/datetime';
import type { DeviationDetail } from '@/types/deviation';

jest.mock('@/hooks/use-deviations', () => ({
  useTransitionDeviation: jest.fn(),
  useVerifyDeviation: jest.fn(),
  useCloseDeviation: jest.fn(),
}));

const mockTransition = jest.fn();
const mockVerify = jest.fn();
const mockClose = jest.fn();

const detail: DeviationDetail = {
  id: 'dev-1',
  code: 'DV-2026-0001',
  status: 'IN_TREATMENT',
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
  cause: null,
  correctiveAction: null,
  disposition: null,
  verificationMethod: null,
  verificationResult: null,
  verificationPassed: null,
  evidence: null,
  verifiedBy: null,
  verifiedAt: null,
  closedAt: null,
  reopenedAt: null,
  version: 7,
  createdBy: 'u1',
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-10T08:00:00.000Z',
  events: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  (useTransitionDeviation as jest.Mock).mockReturnValue({
    mutateAsync: mockTransition,
    isPending: false,
  });
  (useVerifyDeviation as jest.Mock).mockReturnValue({
    mutateAsync: mockVerify,
    isPending: false,
  });
  (useCloseDeviation as jest.Mock).mockReturnValue({
    mutateAsync: mockClose,
    isPending: false,
  });
});

describe('ContainDialog', () => {
  it('exige contenção e não chama a API', async () => {
    const user = userEvent.setup();
    render(<ContainDialog deviation={detail} open onOpenChange={jest.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Conter' }));
    expect(screen.getByText('Informe a contenção')).toBeInTheDocument();
    expect(mockTransition).not.toHaveBeenCalled();
  });

  it('limpa o erro de validação ao editar o campo', async () => {
    const user = userEvent.setup();
    render(<ContainDialog deviation={detail} open onOpenChange={jest.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Conter' }));
    expect(screen.getByText('Informe a contenção')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Contenção'), 'Produto isolado');
    expect(screen.queryByText('Informe a contenção')).not.toBeInTheDocument();
  });
});

describe('TreatmentDialog', () => {
  it('de re-tratativa envia treat em IN_TREATMENT', async () => {
    mockTransition.mockResolvedValue({});
    const user = userEvent.setup();
    render(
      <TreatmentDialog
        deviation={detail}
        open
        onOpenChange={jest.fn()}
        mode="retreat"
      />,
    );
    await user.type(screen.getByLabelText('Causa'), 'Falha no termostato');
    await user.type(
      screen.getByLabelText('Ação corretiva'),
      'Substituir termostato',
    );
    await user.type(screen.getByLabelText('Disposição'), 'Descartar');
    await user.type(screen.getByLabelText('Observações'), 'Revisão');
    await user.click(
      screen.getByRole('button', { name: 'Revisar tratamento' }),
    );
    await waitFor(() =>
      expect(mockTransition).toHaveBeenCalledWith({
        id: 'dev-1',
        action: 'treat',
        version: 7,
        cause: 'Falha no termostato',
        correctiveAction: 'Substituir termostato',
        disposition: 'Descartar',
        notes: 'Revisão',
      }),
    );
  });

  it('de primeira tratativa envia treat em CONTAINED', async () => {
    mockTransition.mockResolvedValue({});
    const user = userEvent.setup();
    render(
      <TreatmentDialog
        deviation={{ ...detail, status: 'CONTAINED' }}
        open
        onOpenChange={jest.fn()}
        mode="first"
      />,
    );
    await user.type(screen.getByLabelText('Causa'), 'Termostato defeituoso');
    await user.type(
      screen.getByLabelText('Ação corretiva'),
      'Trocar o termostato',
    );
    await user.click(screen.getByRole('button', { name: 'Tratar' }));

    await waitFor(() =>
      expect(mockTransition).toHaveBeenCalledWith({
        id: 'dev-1',
        action: 'treat',
        version: 7,
        cause: 'Termostato defeituoso',
        correctiveAction: 'Trocar o termostato',
      }),
    );
  });
});

describe('VerificationDialog', () => {
  it('envia passed false e mantém o diálogo em 409', async () => {
    mockVerify.mockRejectedValue({
      response: { status: 409, data: { message: 'Desvio alterado por outro usuário' } },
    });
    const onOpenChange = jest.fn();
    const onConflict = jest.fn();
    const user = userEvent.setup();
    render(
      <VerificationDialog
        deviation={detail}
        open
        onOpenChange={onOpenChange}
        onConflict={onConflict}
      />,
    );
    await user.type(screen.getByLabelText('Método'), 'Análise');
    await user.type(screen.getByLabelText('Resultado'), 'Reprovado');
    await user.type(screen.getByLabelText('Evidência'), 'Foto');
    await user.type(screen.getByLabelText('Observações'), 'Nota');
    await user.click(
      screen.getByRole('combobox', { name: 'Eficácia comprovada' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Não' }));
    await user.click(screen.getByRole('button', { name: 'Verificar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Desvio alterado por outro usuário',
    );
    expect(mockVerify).toHaveBeenCalledWith({
      id: 'dev-1',
      version: 7,
      verificationMethod: 'Análise',
      verificationResult: 'Reprovado',
      evidence: 'Foto',
      verificationPassed: false,
      notes: 'Nota',
    });
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(onConflict).toHaveBeenCalled();
  });
});

describe('CloseDeviationDialog', () => {
  it('envia disposition e notes', async () => {
    mockClose.mockResolvedValue({});
    const onOpenChange = jest.fn();
    const user = userEvent.setup();
    render(
      <CloseDeviationDialog
        deviation={detail}
        open
        onOpenChange={onOpenChange}
      />,
    );
    await user.type(screen.getByLabelText('Disposição'), 'Descartar');
    await user.type(screen.getByLabelText('Observações'), 'Encerrado');
    await user.click(screen.getByRole('button', { name: 'Encerrar' }));

    await waitFor(() =>
      expect(mockClose).toHaveBeenCalledWith({
        id: 'dev-1',
        version: 7,
        disposition: 'Descartar',
        notes: 'Encerrado',
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('ReopenDialog', () => {
  it('exige prazo futuro e justificativa', async () => {
    const user = userEvent.setup();
    render(<ReopenDialog deviation={detail} open onOpenChange={jest.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Reabrir' }));
    expect(screen.getByText('Informe um novo prazo')).toBeInTheDocument();
    expect(
      screen.getByText('Informe a justificativa da reabertura'),
    ).toBeInTheDocument();
    expect(mockTransition).not.toHaveBeenCalled();
  });

  it('rejeita prazo no passado', async () => {
    const user = userEvent.setup();
    render(<ReopenDialog deviation={detail} open onOpenChange={jest.fn()} />);
    await user.type(screen.getByLabelText('Novo prazo'), '2020-01-01T10:00');
    await user.type(
      screen.getByLabelText('Justificativa'),
      'Reprovado na verificação',
    );
    await user.click(screen.getByRole('button', { name: 'Reabrir' }));
    expect(screen.getByText('Informe um novo prazo futuro')).toBeInTheDocument();
    expect(mockTransition).not.toHaveBeenCalled();
  });

  it('envia newDueAt ISO e notes', async () => {
    mockTransition.mockResolvedValue({});
    const onOpenChange = jest.fn();
    const user = userEvent.setup();
    render(
      <ReopenDialog deviation={detail} open onOpenChange={onOpenChange} />,
    );
    await user.type(screen.getByLabelText('Novo prazo'), '2027-01-01T10:00');
    await user.type(
      screen.getByLabelText('Justificativa'),
      'Reprovado na verificação',
    );
    await user.click(screen.getByRole('button', { name: 'Reabrir' }));

    await waitFor(() =>
      expect(mockTransition).toHaveBeenCalledWith({
        id: 'dev-1',
        action: 'reopen',
        version: 7,
        newDueAt: dateTimeLocalToIso('2027-01-01T10:00'),
        notes: 'Reprovado na verificação',
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
