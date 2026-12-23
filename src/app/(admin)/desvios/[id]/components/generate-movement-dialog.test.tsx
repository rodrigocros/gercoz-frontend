import userEvent from '@testing-library/user-event';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import GenerateMovementDialog from './generate-movement-dialog';
import { useGenerateDeviationMovement } from '@/hooks/use-deviations';
import type { DeviationDetail } from '@/types/deviation';

jest.mock('@/hooks/use-deviations', () => ({
  useGenerateDeviationMovement: jest.fn(),
}));

const mockGenerate = jest.fn();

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
  ingredientId: 'ing-1',
  ingredient: { id: 'ing-1', name: 'Frango', unit: 'KG' },
  originStep: 'Cocção',
  impactedQuantity: 2.5,
  impactedUnit: 'KG',
  description: 'Desvio de temperatura',
  containment: null,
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
  version: 3,
  createdBy: 'u1',
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-10T08:00:00.000Z',
  events: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  (useGenerateDeviationMovement as jest.Mock).mockReturnValue({
    mutateAsync: mockGenerate,
    isPending: false,
  });
});

describe('GenerateMovementDialog', () => {
  it('abre com perda e quantidade impactada como padrão', async () => {
    const onOpenChange = jest.fn();
    const user = userEvent.setup();
    render(
      <GenerateMovementDialog
        deviation={detail}
        open
        onOpenChange={onOpenChange}
      />,
    );

    expect(screen.getByLabelText(/Quantidade/)).toHaveValue('2,5');
    expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveTextContent(
      'Perda',
    );

    await user.type(
      screen.getByLabelText('Observação (opcional)'),
      'Descarte após reprovação',
    );
    await user.click(
      screen.getByRole('button', { name: 'Confirmar movimentação' }),
    );

    await waitFor(() =>
      expect(mockGenerate).toHaveBeenCalledWith({
        id: 'dev-1',
        type: 'LOSS',
        quantity: 2.5,
        notes: 'Descarte após reprovação',
      }),
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('permite escolher ajuste e mostra erro de saldo insuficiente', async () => {
    mockGenerate.mockRejectedValue({
      response: { data: { message: 'Estoque insuficiente' } },
    });
    const user = userEvent.setup();
    render(
      <GenerateMovementDialog
        deviation={detail}
        open
        onOpenChange={jest.fn()}
      />,
    );

    await user.click(screen.getByRole('combobox', { name: 'Tipo' }));
    await user.click(await screen.findByRole('option', { name: 'Ajuste' }));
    await user.click(
      screen.getByRole('button', { name: 'Confirmar movimentação' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Estoque insuficiente',
    );
    expect(mockGenerate).toHaveBeenCalledWith({
      id: 'dev-1',
      type: 'ADJUSTMENT',
      quantity: 2.5,
    });
  });

  it('bloqueia quantidade inválida sem chamar a API', async () => {
    const user = userEvent.setup();
    render(
      <GenerateMovementDialog
        deviation={detail}
        open
        onOpenChange={jest.fn()}
      />,
    );
    const quantity = screen.getByLabelText(/Quantidade/);
    fireEvent.change(quantity, { target: { value: '0' } });
    expect(quantity).toHaveValue('0');
    await user.click(
      screen.getByRole('button', { name: 'Confirmar movimentação' }),
    );
    expect(
      await screen.findByText('A quantidade deve ser maior que zero'),
    ).toBeInTheDocument();
    expect(mockGenerate).not.toHaveBeenCalled();
  });
});
