import userEvent from '@testing-library/user-event';
import { render, screen, fireEvent } from '@testing-library/react';
import ProducaoPage from './page';
import {
  useExportProductionOrderCsv,
  useProductionOrders,
} from '@/hooks/use-production';
import { useRouter } from 'next/navigation';
import { dateInputToStartOfDayIso } from '@/lib/datetime';

jest.mock('@/hooks/use-production', () => ({
  useProductionOrders: jest.fn(),
  useExportProductionOrderCsv: jest.fn(),
}));

jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));

const mockPush = jest.fn();
const mockExport = jest.fn();

const orders = [
  {
    id: 'o1',
    code: 'LOTE-1',
    status: 'IN_PROGRESS',
    plannedWeight: 3.6,
    plannedPortions: 24,
    actualWeight: 3,
    actualPortions: 22,
    createdAt: '2026-12-10T08:00:00.000Z',
    sheet: { id: 'sh1', code: 'PROT-001', name: 'Proteína base' },
    revision: { id: 'r1', yieldUnit: 'KG' },
  },
  {
    id: 'o2',
    code: 'LOTE-2',
    status: 'CLOSED',
    plannedWeight: 5,
    plannedPortions: 30,
    actualWeight: 4.8,
    actualPortions: 28,
    createdAt: '2026-12-11T10:00:00.000Z',
    sheet: { id: 'sh2', code: 'PROT-002', name: 'Molho base' },
    revision: { id: 'r2', yieldUnit: 'KG' },
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  (useProductionOrders as jest.Mock).mockReturnValue({
    data: orders,
    isLoading: false,
    error: null,
  });
  (useExportProductionOrderCsv as jest.Mock).mockReturnValue({
    mutate: mockExport,
  });
});

describe('ProducaoPage', () => {
  it('mostra os lotes com status, planejado e realizado', () => {
    render(<ProducaoPage />);
    expect(screen.getByText('LOTE-1')).toBeInTheDocument();
    expect(screen.getByText('Em andamento')).toBeInTheDocument();
    expect(screen.getByText('PROT-001')).toBeInTheDocument();
    expect(screen.getByText('3,6 kg')).toBeInTheDocument();
  });

  it('abre o detalhe ao clicar em Abrir', async () => {
    const user = userEvent.setup();
    render(<ProducaoPage />);
    await user.click(screen.getByRole('button', { name: 'Abrir LOTE-1' }));
    expect(mockPush).toHaveBeenCalledWith('/producao/o1');
  });

  it('filtra por status e período no dia local', async () => {
    const user = userEvent.setup();
    render(<ProducaoPage />);
    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'Fechado' }));
    fireEvent.change(screen.getByLabelText('De'), {
      target: { value: '2026-12-01' },
    });
    expect(useProductionOrders).toHaveBeenLastCalledWith({
      status: 'CLOSED',
      from: dateInputToStartOfDayIso('2026-12-01'),
      to: undefined,
    });
  });

  it('exporta o CSV da linha', async () => {
    const user = userEvent.setup();
    render(<ProducaoPage />);
    await user.click(screen.getByRole('button', { name: 'CSV LOTE-1' }));
    expect(mockExport).toHaveBeenCalledWith({ id: 'o1', code: 'LOTE-1' });
  });

  it('mostra estado vazio', () => {
    (useProductionOrders as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });
    render(<ProducaoPage />);
    expect(screen.getByText('Nenhum lote encontrado')).toBeInTheDocument();
  });

  it('mostra o carregamento', () => {
    (useProductionOrders as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    });
    render(<ProducaoPage />);
    expect(screen.getByText('Carregando...')).toBeInTheDocument();
  });

  it('mostra o erro da API', () => {
    (useProductionOrders as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: { response: { data: { message: 'Falha ao carregar' } } },
    });
    render(<ProducaoPage />);
    expect(screen.getByText('Falha ao carregar')).toBeInTheDocument();
  });

  it('filtra por código na busca', () => {
    render(<ProducaoPage />);
    fireEvent.change(screen.getByLabelText('Buscar por código'), {
      target: { value: 'LOTE-2' },
    });
    expect(screen.getByText('LOTE-2')).toBeInTheDocument();
    expect(screen.queryByText('LOTE-1')).not.toBeInTheDocument();
  });
});
