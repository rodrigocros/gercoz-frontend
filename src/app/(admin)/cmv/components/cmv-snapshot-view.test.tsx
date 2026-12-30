import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CmvSnapshotView from './cmv-snapshot-view';
import { makePeriodDetail, makeSnapshot } from '../test-fixtures';
import type {
  CmvSnapshot,
  CmvSnapshotPayload,
  CmvSummary,
} from '@/types/cmv';

const v2 = makeSnapshot(2);
const v1: CmvSnapshot = {
  ...makeSnapshot(1),
  createdAt: '2026-12-30T12:00:00.000Z',
  createdBy: 'user-chef',
  payload: {
    ...makeSnapshot(1).payload,
    desvioCmv: 111,
    cmvTeorico: 444,
    byClass: {
      ...makeSnapshot(1).payload.byClass,
      ACABADO: {
        ...makeSnapshot(1).payload.byClass.ACABADO,
        deviationValue: 11,
      },
    },
  },
  summary: { ...makeSnapshot(1).summary, cmvTeorico: 444 },
};

describe('CmvSnapshotView', () => {
  it('mostra snapshot congelado com classes MP/INT/WIP/PA, reconciliação e desvio', () => {
    render(
      <CmvSnapshotView
        period={makePeriodDetail({
          status: 'CLOSED',
          version: 2,
          snapshots: [v2, v1],
        })}
      />,
    );

    expect(screen.getByText(/Snapshot congelado/)).toBeInTheDocument();
    expect(screen.getByTestId('snapshot-frozen-badge')).toHaveTextContent(
      'Congelado',
    );
    const classes = screen.getByTestId('snapshot-classes');
    expect(within(classes).getByTestId('snapshot-class-MATERIA_PRIMA')).toHaveTextContent(
      'MP — Matéria-prima',
    );
    expect(within(classes).getByTestId('snapshot-class-INTERMEDIARIO')).toHaveTextContent(
      'INT — Intermediário',
    );
    expect(within(classes).getByTestId('snapshot-class-WIP')).toHaveTextContent(
      'WIP — Em andamento',
    );
    expect(within(classes).getByTestId('snapshot-class-ACABADO')).toHaveTextContent(
      'PA — Produto acabado',
    );
    expect(within(classes).getByTestId('snapshot-class-MATERIA_PRIMA')).toHaveTextContent(
      'R$ 1.000,00',
    );
    expect(within(classes).getByTestId('snapshot-class-MATERIA_PRIMA')).toHaveTextContent(
      'R$ 200,00',
    );

    expect(screen.getByTestId('snapshot-desvio-cmv')).toHaveTextContent(
      'R$ 300,00',
    );
    expect(screen.getByTestId('snapshot-desvio-teorico')).toHaveTextContent(
      'R$ 80,00',
    );
    const recon = screen.getByTestId('snapshot-reconciliation');
    expect(recon).toHaveTextContent('R$ 800,00');
    expect(recon).toHaveTextContent('R$ 200,00');
    expect(recon).toHaveTextContent('R$ 2.000,00');
  });

  it('mostra tabelas por categoria, canal, dia, item, maiores impactos e avisos', () => {
    render(
      <CmvSnapshotView
        period={makePeriodDetail({ status: 'CLOSED', snapshots: [v2, v1] })}
      />,
    );

    const categories = screen.getByTestId('snapshot-by-category');
    expect(within(categories).getByText('Carnes')).toBeInTheDocument();
    expect(within(categories).getByText('Bebidas')).toBeInTheDocument();

    const channels = screen.getByTestId('snapshot-by-channel');
    expect(within(channels).getByText('Mesa')).toBeInTheDocument();
    expect(within(channels).getByText('Balcão')).toBeInTheDocument();

    const days = screen.getByTestId('snapshot-by-day');
    expect(within(days).getByText('01/12/2026')).toBeInTheDocument();

    const items = screen.getByTestId('snapshot-by-item');
    expect(within(items).getByText('Frango')).toBeInTheDocument();

    const impacts = screen.getByTestId('snapshot-top-impacts');
    expect(within(impacts).getAllByText('Frango').length).toBeGreaterThan(0);
    expect(within(impacts).getByText('Leite')).toBeInTheDocument();

    const warnings = screen.getByTestId('snapshot-warnings');
    expect(warnings).toHaveTextContent('Vendas anteriores à migração');
    expect(warnings).toHaveTextContent('Saldo estimado');
  });

  it('lista versões e alterna o snapshot exibido', async () => {
    const user = userEvent.setup();
    render(
      <CmvSnapshotView
        period={makePeriodDetail({ status: 'REOPENED', snapshots: [v2, v1] })}
      />,
    );

    const versions = screen.getByTestId('snapshot-versions');
    expect(within(versions).getByText(/Versão 2/)).toBeInTheDocument();
    expect(within(versions).getByText(/Versão 1/)).toBeInTheDocument();
    expect(versions).toHaveTextContent('user-admin');
    expect(versions).toHaveTextContent('user-chef');

    expect(screen.getByTestId('snapshot-desvio-cmv')).toHaveTextContent(
      'R$ 300,00',
    );
    await user.click(
      within(versions).getByRole('button', { name: /Versão 1/ }),
    );
    expect(screen.getByTestId('snapshot-desvio-cmv')).toHaveTextContent(
      'R$ 111,00',
    );
    expect(screen.getByTestId('snapshot-cmv-teorico')).toHaveTextContent(
      'R$ 444,00',
    );
  });

  it('mostra estado vazio quando o período ainda não tem snapshot', () => {
    render(
      <CmvSnapshotView
        period={makePeriodDetail({ status: 'OPEN', snapshots: [] })}
      />,
    );
    expect(screen.getByText(/ainda não possui snapshot/i)).toBeInTheDocument();
    expect(
      screen.queryByTestId('snapshot-frozen-badge'),
    ).not.toBeInTheDocument();
  });

  it('renderiza sem crashar snapshot legado/parcial com campos ausentes', () => {
    const legacySnapshot = {
      id: 'snap-legacy',
      periodId: 'p1',
      version: 1,
      payload: {
        cmvTeorico: 123,
        period: {
          id: 'p1',
          type: 'MONTHLY',
          periodKey: '2026-11',
          version: 1,
          startDate: '2026-11-01T12:00:00.000Z',
          endDate: '2026-11-30T12:00:00.000Z',
        },
      } as unknown as CmvSnapshotPayload,
      summary: undefined as unknown as CmvSummary,
      createdBy: 'user-admin',
      createdAt: null,
    } as CmvSnapshot;

    render(
      <CmvSnapshotView
        period={makePeriodDetail({
          id: 'p-legacy',
          status: 'CLOSED',
          snapshots: [legacySnapshot],
        })}
      />,
    );

    expect(screen.getByTestId('snapshot-classes')).toBeInTheDocument();
    for (const cls of [
      'MATERIA_PRIMA',
      'INTERMEDIARIO',
      'WIP',
      'ACABADO',
    ]) {
      expect(screen.getByTestId(`snapshot-class-${cls}`)).toBeInTheDocument();
    }
    expect(screen.getByTestId('snapshot-cmv-teorico')).toHaveTextContent(
      'R$ 123,00',
    );
    expect(screen.getByTestId('snapshot-desvio-cmv')).toHaveTextContent(
      'R$ 0,00',
    );
    expect(screen.getByTestId('snapshot-desvio-teorico')).toHaveTextContent(
      'R$ 0,00',
    );
    expect(screen.getByTestId('snapshot-by-day')).toHaveTextContent(
      'Por dia',
    );
    expect(screen.getByTestId('snapshot-top-impacts')).toHaveTextContent(
      'Sem impactos relevantes',
    );
    expect(screen.getByTestId('snapshot-warnings')).toHaveTextContent(
      'Nenhum aviso registrado',
    );
  });

  it('reseta a versão selecionada ao trocar de período voltando para a mais recente', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <CmvSnapshotView
        period={makePeriodDetail({
          id: 'p1',
          status: 'REOPENED',
          snapshots: [v2, v1],
        })}
      />,
    );
    await user.click(
      within(screen.getByTestId('snapshot-versions')).getByRole('button', {
        name: /Versão 1/,
      }),
    );
    expect(screen.getByTestId('snapshot-desvio-cmv')).toHaveTextContent(
      'R$ 111,00',
    );

    const otherPeriodSnapshot: CmvSnapshot = {
      ...makeSnapshot(5),
      id: 'snap-p2-v5',
      periodId: 'p2',
      payload: { ...makeSnapshot(5).payload, desvioCmv: 888 },
    };
    rerender(
      <CmvSnapshotView
        period={makePeriodDetail({
          id: 'p2',
          status: 'CLOSED',
          snapshots: [otherPeriodSnapshot],
        })}
      />,
    );
    await waitFor(() =>
      expect(screen.getByTestId('snapshot-desvio-cmv')).toHaveTextContent(
        'R$ 888,00',
      ),
    );
    expect(screen.getByText(/Versão 5/)).toBeInTheDocument();
  });
});
