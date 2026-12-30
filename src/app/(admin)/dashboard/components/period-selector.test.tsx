import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DashboardPeriodSelector, {
  computeDashboardMonthRange,
  createDashboardPeriodSelection,
  isDashboardRangeInverted,
  isDashboardRangeValid,
  resolveDashboardRange,
  type DashboardPeriodSelection,
} from './period-selector';

describe('dashboard period range helpers', () => {
  it('resolve Hoje para um único dia (from = to)', () => {
    const selection = createDashboardPeriodSelection(new Date(2026, 11, 29));
    expect(
      resolveDashboardRange({
        ...selection,
        mode: 'today',
        date: '2026-12-29',
      }),
    ).toEqual({ from: '2026-12-29', to: '2026-12-29' });
  });

  it('resolve 7 dias incluindo hoje (hoje - 6)', () => {
    const selection = createDashboardPeriodSelection(new Date(2026, 11, 29));
    expect(
      resolveDashboardRange({
        ...selection,
        mode: '7d',
        date: '2026-12-29',
      }),
    ).toEqual({ from: '2026-12-23', to: '2026-12-29' });
    expect(
      resolveDashboardRange({
        ...selection,
        mode: '7d',
        date: '2026-01-03',
      }),
    ).toEqual({ from: '2025-12-28', to: '2026-01-03' });
  });

  it('resolve Mês corrente com primeiro/último dia e bissexto', () => {
    expect(computeDashboardMonthRange('2026-12-29')).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(computeDashboardMonthRange('2026-02-10')).toEqual({
      from: '2026-02-01',
      to: '2026-02-28',
    });
    expect(computeDashboardMonthRange('2028-02-10')).toEqual({
      from: '2028-02-01',
      to: '2028-02-29',
    });
  });

  it('resolve intervalo personalizado e detecta intervalo invertido', () => {
    const base = createDashboardPeriodSelection(new Date(2026, 11, 29));
    const custom: DashboardPeriodSelection = {
      ...base,
      mode: 'custom',
      from: '2026-11-05',
      to: '2026-11-20',
    };
    expect(resolveDashboardRange(custom)).toEqual({
      from: '2026-11-05',
      to: '2026-11-20',
    });
    expect(isDashboardRangeInverted(custom)).toBe(false);
    expect(isDashboardRangeValid(resolveDashboardRange(custom))).toBe(true);

    const inverted: DashboardPeriodSelection = {
      ...custom,
      from: '2026-12-25',
      to: '2026-11-20',
    };
    expect(isDashboardRangeInverted(inverted)).toBe(true);
    expect(isDashboardRangeValid(resolveDashboardRange(inverted))).toBe(false);
  });

  it('cria seleção padrão no mês corrente com from/to explícitos', () => {
    expect(createDashboardPeriodSelection(new Date(2026, 11, 29))).toEqual({
      mode: 'month',
      date: '2026-12-29',
      from: '2026-12-01',
      to: '2026-12-31',
    });
  });
});

describe('DashboardPeriodSelector', () => {
  const referenceDate = new Date(2026, 11, 29);
  const base = createDashboardPeriodSelection(referenceDate);

  it('mostra intervalo resolvido e emite mudanças de preset', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    const { rerender } = render(
      <DashboardPeriodSelector
        value={base}
        onChange={onChange}
        referenceDate={referenceDate}
      />,
    );

    expect(screen.getByTestId('dashboard-range-label')).toHaveTextContent(
      '01/12/2026 a 31/12/2026',
    );

    await user.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: 'today', date: '2026-12-29' }),
    );

    rerender(
      <DashboardPeriodSelector
        value={{ ...base, mode: 'today' }}
        onChange={onChange}
        referenceDate={referenceDate}
      />,
    );
    expect(screen.getByTestId('dashboard-range-label')).toHaveTextContent(
      '29/12/2026 a 29/12/2026',
    );

    await user.click(screen.getByRole('button', { name: '7 dias' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: '7d', date: '2026-12-29' }),
    );

    rerender(
      <DashboardPeriodSelector
        value={{ ...base, mode: '7d' }}
        onChange={onChange}
        referenceDate={referenceDate}
      />,
    );
    expect(screen.getByTestId('dashboard-range-label')).toHaveTextContent(
      '23/12/2026 a 29/12/2026',
    );

    await user.click(screen.getByRole('button', { name: 'Mês corrente' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: 'month', date: '2026-12-29' }),
    );
  });

  it('ao escolher intervalo personalizado deriva from/to do intervalo atual', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(
      <DashboardPeriodSelector
        value={base}
        onChange={onChange}
        referenceDate={referenceDate}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: 'Intervalo personalizado' }),
    );
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        mode: 'custom',
        from: '2026-12-01',
        to: '2026-12-31',
      }),
    );
  });

  it('edita datas no intervalo personalizado e exibe alerta quando invertido', () => {
    const onChange = jest.fn();
    const customValue: DashboardPeriodSelection = {
      ...base,
      mode: 'custom',
      from: '2026-11-05',
      to: '2026-11-20',
    };
    const { rerender } = render(
      <DashboardPeriodSelector
        value={customValue}
        onChange={onChange}
        referenceDate={referenceDate}
      />,
    );

    expect(screen.getByLabelText('De')).toHaveValue('2026-11-05');
    expect(screen.getByLabelText('Até')).toHaveValue('2026-11-20');
    expect(screen.getByTestId('dashboard-range-label')).toHaveTextContent(
      '05/11/2026 a 20/11/2026',
    );

    fireEvent.change(screen.getByLabelText('De'), {
      target: { value: '2026-12-25' },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ from: '2026-12-25', to: '2026-11-20' }),
    );

    rerender(
      <DashboardPeriodSelector
        value={{ ...customValue, from: '2026-12-25' }}
        onChange={onChange}
        referenceDate={referenceDate}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'A data inicial deve ser anterior ou igual à data final.',
    );
  });
});
