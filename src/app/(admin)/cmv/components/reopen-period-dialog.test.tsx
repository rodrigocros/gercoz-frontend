import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReopenPeriodDialog from './reopen-period-dialog';
import { useReopenPeriod } from '@/hooks/use-cmv';
import { makePeriod } from '../test-fixtures';

jest.mock('@/hooks/use-cmv', () => ({
  useReopenPeriod: jest.fn(),
}));

const mockReopen = jest.fn();
const onOpenChange = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockReopen.mockResolvedValue(makePeriod({ status: 'REOPENED' }));
  (useReopenPeriod as jest.Mock).mockReturnValue({
    mutateAsync: mockReopen,
    isPending: false,
  });
});

describe('ReopenPeriodDialog', () => {
  it('exige motivo não em branco sem chamar o backend', async () => {
    const user = userEvent.setup();
    render(
      <ReopenPeriodDialog
        open
        period={makePeriod({ status: 'CLOSED' })}
        onOpenChange={onOpenChange}
      />,
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar reabertura' }),
    );
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Informe o motivo da reabertura',
    );
    expect(mockReopen).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText('Motivo da reabertura'), '   ');
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar reabertura' }),
    );
    expect(mockReopen).not.toHaveBeenCalled();
  });

  it('envia motivo aparado e fecha ao concluir', async () => {
    const user = userEvent.setup();
    render(
      <ReopenPeriodDialog
        open
        period={makePeriod({ status: 'CLOSED' })}
        onOpenChange={onOpenChange}
      />,
    );
    const dialog = await screen.findByRole('dialog');
    await user.type(
      within(dialog).getByLabelText('Motivo da reabertura'),
      '  Erro na contagem do frango  ',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar reabertura' }),
    );

    await waitFor(() =>
      expect(mockReopen).toHaveBeenCalledWith({
        id: 'p1',
        reason: 'Erro na contagem do frango',
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('exibe erro 409 do backend e mantém o diálogo aberto', async () => {
    const user = userEvent.setup();
    mockReopen.mockRejectedValue({
      response: {
        status: 409,
        data: { message: 'Somente períodos fechados podem ser reabertos' },
      },
    });
    render(
      <ReopenPeriodDialog
        open
        period={makePeriod({ status: 'CLOSED' })}
        onOpenChange={onOpenChange}
      />,
    );
    const dialog = await screen.findByRole('dialog');
    await user.type(
      within(dialog).getByLabelText('Motivo da reabertura'),
      'Corrigir lote',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirmar reabertura' }),
    );

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Somente períodos fechados podem ser reabertos',
    );
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(mockReopen).toHaveBeenCalledTimes(1);
  });
});
