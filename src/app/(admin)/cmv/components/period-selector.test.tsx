import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PeriodSelector, {
  createDefaultSelection,
  resolveCmvRange,
} from './period-selector';

describe('resolveCmvRange', () => {
  it('resolve dia único', () => {
    expect(
      resolveCmvRange({
        ...createDefaultSelection(),
        mode: 'daily',
        date: '2026-12-15',
      }),
    ).toEqual({ from: '2026-12-15', to: '2026-12-15' });
  });

  it('resolve semana de segunda a domingo', () => {
    expect(
      resolveCmvRange({
        ...createDefaultSelection(),
        mode: 'weekly',
        date: '2026-12-29',
      }),
    ).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });

  it('resolve semana quando a data é domingo', () => {
    expect(
      resolveCmvRange({
        ...createDefaultSelection(),
        mode: 'weekly',
        date: '2026-12-27',
      }),
    ).toEqual({ from: '2026-12-21', to: '2026-12-27' });
  });

  it('resolve mês calendário incluindo fevereiro e bissexto', () => {
    expect(
      resolveCmvRange({
        ...createDefaultSelection(),
        mode: 'monthly',
        month: '2026-02',
      }),
    ).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(
      resolveCmvRange({
        ...createDefaultSelection(),
        mode: 'monthly',
        month: '2028-02',
      }),
    ).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(
      resolveCmvRange({
        ...createDefaultSelection(),
        mode: 'monthly',
        month: '2026-12',
      }),
    ).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('resolve intervalo personalizado', () => {
    expect(
      resolveCmvRange({
        ...createDefaultSelection(),
        mode: 'custom',
        from: '2026-11-05',
        to: '2026-11-20',
      }),
    ).toEqual({ from: '2026-11-05', to: '2026-11-20' });
  });
});

describe('PeriodSelector', () => {
  it('mostra intervalo resolvido e alterna para dia, semana, mês e personalizado', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    const value = {
      ...createDefaultSelection(),
      mode: 'monthly' as const,
      month: '2026-12',
    };
    const { rerender } = render(
      <PeriodSelector value={value} onChange={onChange} />,
    );

    expect(screen.getByTestId('cmv-range-label')).toHaveTextContent(
      '01/12/2026 a 31/12/2026',
    );

    await user.click(screen.getByRole('button', { name: 'Diário' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: 'daily' }),
    );

    rerender(
      <PeriodSelector
        value={{ ...value, mode: 'daily', date: '2026-12-15' }}
        onChange={onChange}
      />,
    );
    expect(screen.getByTestId('cmv-range-label')).toHaveTextContent(
      '15/12/2026 a 15/12/2026',
    );

    await user.click(screen.getByRole('button', { name: 'Semanal' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: 'weekly' }),
    );
    expect(screen.queryByLabelText('Mês')).not.toBeInTheDocument();

    rerender(
      <PeriodSelector
        value={{ ...value, mode: 'weekly', date: '2026-12-29' }}
        onChange={onChange}
      />,
    );
    expect(screen.getByTestId('cmv-range-label')).toHaveTextContent(
      '28/12/2026 a 03/01/2027',
    );

    await user.click(
      screen.getByRole('button', { name: 'Intervalo personalizado' }),
    );
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: 'custom' }),
    );

    rerender(
      <PeriodSelector
        value={{
          ...value,
          mode: 'custom',
          from: '2026-11-05',
          to: '2026-11-20',
        }}
        onChange={onChange}
      />,
    );
    expect(screen.getByTestId('cmv-range-label')).toHaveTextContent(
      '05/11/2026 a 20/11/2026',
    );
    expect(screen.getByLabelText('De')).toHaveValue('2026-11-05');
    expect(screen.getByLabelText('Até')).toHaveValue('2026-11-20');
  });

  it('dispara mudança de data no modo semanal e mês no modo mensal', async () => {
    const onChange = jest.fn();
    const base = createDefaultSelection();
    const { rerender } = render(
      <PeriodSelector
        value={{ ...base, mode: 'weekly', date: '2026-12-29' }}
        onChange={onChange}
      />,
    );
    fireEvent.change(screen.getByLabelText('Data de referência'), {
      target: { value: '2026-12-10' },
    });
    expect(onChange).toHaveBeenCalledWith({
      ...base,
      mode: 'weekly',
      date: '2026-12-10',
    });

    onChange.mockClear();
    rerender(
      <PeriodSelector
        value={{ ...base, mode: 'monthly', month: '2026-12' }}
        onChange={onChange}
      />,
    );
    fireEvent.change(screen.getByLabelText('Mês'), {
      target: { value: '2026-11' },
    });
    expect(onChange).toHaveBeenCalledWith({
      ...base,
      mode: 'monthly',
      month: '2026-11',
    });
  });

  it('deriva os campos do novo modo a partir do intervalo atual', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    const monthly = {
      ...createDefaultSelection(),
      mode: 'monthly' as const,
      month: '2026-11',
    };
    const { rerender } = render(
      <PeriodSelector value={monthly} onChange={onChange} />,
    );
    await user.click(
      screen.getByRole('button', { name: 'Intervalo personalizado' }),
    );
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        mode: 'custom',
        from: '2026-11-01',
        to: '2026-11-30',
      }),
    );

    onChange.mockClear();
    const daily = {
      ...createDefaultSelection(),
      mode: 'daily' as const,
      date: '2026-12-15',
    };
    rerender(<PeriodSelector value={daily} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Mensal' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: 'monthly', month: '2026-12' }),
    );

    onChange.mockClear();
    rerender(
      <PeriodSelector
        value={{ ...daily, mode: 'daily', date: '2026-12-29' }}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Semanal' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: 'weekly', date: '2026-12-29' }),
    );
  });

  it('não permite intervalo personalizado invertido', () => {
    const onChange = jest.fn();
    const base = createDefaultSelection();
    const { rerender } = render(
      <PeriodSelector
        value={{
          ...base,
          mode: 'custom',
          from: '2026-12-10',
          to: '2026-12-20',
        }}
        onChange={onChange}
      />,
    );
    fireEvent.change(screen.getByLabelText('De'), {
      target: { value: '2026-12-25' },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ from: '2026-12-25', to: '2026-12-20' }),
    );
    rerender(
      <PeriodSelector
        value={{
          ...base,
          mode: 'custom',
          from: '2026-12-25',
          to: '2026-12-20',
        }}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'A data inicial deve ser anterior ou igual à data final',
    );
  });
});
