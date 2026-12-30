import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, within } from '@testing-library/react';
import InventarioPage from './page';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import { useCategories } from '@/hooks/use-products';
import {
  useCreateCount,
  useExcludeItem,
  useInventoryCount,
  useInventoryCounts,
  useInventorySchedule,
  useRequestRecount,
  useSectorPolicies,
  useUpsertSectorPolicy,
  useValidateCount,
  useCountItem,
  useCancelCount,
} from '@/hooks/use-inventory';
import type {
  InventorySchedule,
  ManagerCount,
} from '@/types/inventory';

jest.mock('@/hooks/use-inventory', () => ({
  useInventorySchedule: jest.fn(),
  useInventoryCounts: jest.fn(),
  useInventoryCount: jest.fn(),
  useSectorPolicies: jest.fn(),
  useCreateCount: jest.fn(),
  useCountItem: jest.fn(),
  useRequestRecount: jest.fn(),
  useExcludeItem: jest.fn(),
  useValidateCount: jest.fn(),
  useCancelCount: jest.fn(),
  useUpsertSectorPolicy: jest.fn(),
}));
jest.mock('@/hooks/use-products', () => ({ useCategories: jest.fn() }));
jest.mock('@/contexts/auth-context', () => ({ useAuth: jest.fn() }));
jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));

const mockPush = jest.fn();

const managerSchedule: InventorySchedule = {
  date: '2026-12-29',
  weekKey: '2026-W53',
  monthKey: '2026-12',
  groups: [
    {
      frequency: 'WEEKLY',
      sector: 'Câmara fria',
      categoryId: 'cat-1',
      categoryName: 'Carnes',
      items: [
        {
          itemId: 'frango',
          name: 'Frango',
          unit: 'KG',
          frequency: 'WEEKLY',
          stock: 10,
          sector: 'Câmara fria',
          categoryId: 'cat-1',
          categoryName: 'Carnes',
          lastValidated: null,
          openCount: null,
        },
      ],
    },
    {
      frequency: 'DAILY',
      sector: 'Bar',
      categoryId: 'cat-2',
      categoryName: 'Bebidas',
      items: [
        {
          itemId: 'leite',
          name: 'Leite',
          unit: 'L',
          frequency: 'DAILY',
          stock: 3,
          sector: 'Bar',
          categoryId: 'cat-2',
          categoryName: 'Bebidas',
          lastValidated: {
            countId: 'c0',
            type: 'DAILY',
            businessDate: '2026-12-28T12:00:00.000Z',
            validatedAt: '2026-12-28T13:00:00.000Z',
          },
          openCount: { countId: 'c1', status: 'COUNTING' },
        },
      ],
    },
  ],
};

const blindSchedule: InventorySchedule = {
  date: '2026-12-29',
  weekKey: '2026-W53',
  monthKey: '2026-12',
  groups: [
    {
      frequency: 'DAILY',
      sector: 'Bar',
      categoryId: 'cat-2',
      categoryName: 'Bebidas',
      items: [
        {
          itemId: 'leite',
          name: 'Leite',
          unit: 'L',
          frequency: 'DAILY',
          // Mesmo que um saldo chegue por engano, a visão cega não exibe.
          stock: 3,
          sector: 'Bar',
          categoryId: 'cat-2',
          categoryName: 'Bebidas',
          lastValidated: null,
          openCount: null,
        },
      ],
    },
  ],
};

const managerCount: ManagerCount = {
  id: 'c1',
  restaurantId: 'r1',
  type: 'WEEKLY',
  status: 'COUNTING',
  scheduledFor: null,
  cutoffAt: '2026-12-29T12:00:00.000Z',
  businessDate: '2026-12-29T12:00:00.000Z',
  createdBy: 'u1',
  validatedBy: null,
  validatedAt: null,
  notes: 'Semanal da câmara',
  items: [
    {
      id: 'ci-1',
      itemId: 'frango',
      status: 'COUNTED',
      expectedQuantity: 10,
      countedQuantity: 8,
      countedUnit: 'KG',
      countedUnitCost: null,
      countedBy: 'u1',
      countedAt: null,
      recountQuantity: null,
      recountBy: null,
      recountAt: null,
      movedDuringCount: false,
      movementNote: null,
      divergenceQuantity: null,
      adjustmentQuantity: null,
      adjustmentApprovedBy: null,
      adjustmentApprovedAt: null,
      adjustmentMovementId: null,
      adjustmentReason: null,
      exclusionReason: null,
      notes: null,
      item: {
        id: 'frango',
        name: 'Frango',
        unit: 'KG',
        stock: 10,
        costPrice: 20,
        categoryId: 'cat-1',
        categoryName: 'Carnes',
        storageSector: 'Câmara fria',
      },
    },
  ],
};

const blindCount = {
  id: 'c9',
  type: 'DAILY',
  status: 'OPEN',
  scheduledFor: null,
  cutoffAt: '2026-12-29T12:00:00.000Z',
  businessDate: '2026-12-29T12:00:00.000Z',
  notes: 'Contagem cega do bar',
  items: [
    {
      itemId: 'leite',
      name: 'Leite',
      unit: 'L',
      status: 'PENDING',
      countedQuantity: null,
      recountQuantity: null,
      notes: null,
      countedAt: null,
    },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  (useAuth as jest.Mock).mockReturnValue({ user: { role: 'ADMIN' } });
  (useInventorySchedule as jest.Mock).mockReturnValue({
    data: managerSchedule,
    isLoading: false,
    isError: false,
  });
  (useInventoryCounts as jest.Mock).mockReturnValue({
    data: [managerCount],
    isLoading: false,
    isError: false,
  });
  (useSectorPolicies as jest.Mock).mockReturnValue({
    data: [{ id: 'p1', sector: 'Estoque seco', frequency: 'WEEKLY' }],
    isLoading: false,
  });
  (useCategories as jest.Mock).mockReturnValue({
    data: [{ id: 'cat-1', name: 'Carnes' }],
  });
  (useUpsertSectorPolicy as jest.Mock).mockReturnValue({
    mutateAsync: jest.fn(),
    isPending: false,
  });
  (useCreateCount as jest.Mock).mockReturnValue({
    mutateAsync: jest.fn(),
    isPending: false,
  });
  (useCountItem as jest.Mock).mockReturnValue({ mutateAsync: jest.fn() });
  (useRequestRecount as jest.Mock).mockReturnValue({ mutateAsync: jest.fn() });
  (useExcludeItem as jest.Mock).mockReturnValue({ mutateAsync: jest.fn() });
  (useValidateCount as jest.Mock).mockReturnValue({ mutateAsync: jest.fn() });
  (useCancelCount as jest.Mock).mockReturnValue({ mutateAsync: jest.fn() });
  (useInventoryCount as jest.Mock).mockReturnValue({ data: undefined });
});

describe('InventarioPage', () => {
  it('ADMIN vê agenda gerencial agrupada com métricas, saldo, último inventário e contagem aberta', () => {
    render(<InventarioPage />);

    expect(useInventorySchedule).toHaveBeenCalledWith(
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      'manager',
    );
    expect(screen.getByRole('heading', { name: 'Inventário' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Agenda' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Contagens' })).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: 'Políticas de setor' }),
    ).toBeInTheDocument();

    expect(screen.getByText('2026-12-29')).toBeInTheDocument();
    expect(screen.getByText('2026-W53')).toBeInTheDocument();
    expect(screen.getByText('2026-12')).toBeInTheDocument();
    expect(screen.getByTestId('metric-due-items')).toHaveTextContent('2');
    expect(screen.getByTestId('metric-open-counts')).toHaveTextContent('1');

    expect(screen.getByRole('heading', { name: /Semanal/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Diário/ })).toBeInTheDocument();
    expect(screen.getByText(/Setor: Câmara fria/)).toBeInTheDocument();
    expect(screen.getByText(/Categoria: Carnes/)).toBeInTheDocument();
    expect(screen.getByText('Frango')).toBeInTheDocument();
    expect(screen.getByText('Unidade: KG')).toBeInTheDocument();
    expect(screen.getByText(/Saldo: 10 kg/)).toBeInTheDocument();
    expect(screen.getByText('Nunca validado')).toBeInTheDocument();
    expect(screen.getAllByText('Devido').length).toBeGreaterThan(0);

    expect(screen.getByText(/Último inventário: 28\/12\/2026/)).toBeInTheDocument();
    const openLink = screen.getByRole('link', { name: /Contagem aberta/ });
    expect(openLink).toHaveAttribute('href', '/inventario/c1');
  });

  it('filtra agenda por frequência e setor no cliente', async () => {
    const user = userEvent.setup();
    render(<InventarioPage />);

    const frequency = screen.getByRole('combobox', {
      name: 'Filtrar por frequência',
    });
    await user.click(frequency);
    await user.click(await screen.findByRole('option', { name: 'Diário' }));

    expect(screen.queryByText('Frango')).not.toBeInTheDocument();
    expect(screen.getByText('Leite')).toBeInTheDocument();

    await user.click(frequency);
    await user.click(await screen.findByRole('option', { name: 'Todas' }));

    const sector = screen.getByRole('combobox', { name: 'Filtrar por setor' });
    await user.click(sector);
    await user.click(await screen.findByRole('option', { name: 'Bar' }));

    expect(screen.queryByText('Frango')).not.toBeInTheDocument();
    expect(screen.getByText('Leite')).toBeInTheDocument();
  });

  it('filtra agenda por categoria no cliente', async () => {
    const user = userEvent.setup();
    render(<InventarioPage />);

    const category = screen.getByRole('combobox', {
      name: 'Filtrar por categoria',
    });
    await user.click(category);
    await user.click(await screen.findByRole('option', { name: 'Bebidas' }));

    expect(screen.queryByText('Frango')).not.toBeInTheDocument();
    expect(screen.getByText('Leite')).toBeInTheDocument();
  });

  it('ADMIN navega para Contagens, lista com setor/notas/link e abre formulário de criação', async () => {
    const user = userEvent.setup();
    render(<InventarioPage />);

    await user.click(screen.getByRole('tab', { name: 'Contagens' }));

    await waitFor(() =>
      expect(useInventoryCounts).toHaveBeenCalledWith({ view: 'manager' }),
    );
    const card = screen.getByTestId('count-c1');
    expect(within(card).getByText('Semanal')).toBeInTheDocument();
    expect(within(card).getByText('Em contagem')).toBeInTheDocument();
    expect(within(card).getByText(/29\/12\/2026/)).toBeInTheDocument();
    expect(within(card).getByText('Semanal da câmara')).toBeInTheDocument();
    expect(within(card).getByText(/Câmara fria/)).toBeInTheDocument();
    expect(
      within(card).getByRole('link', { name: 'Abrir contagem' }),
    ).toHaveAttribute('href', '/inventario/c1');

    await user.click(screen.getByRole('button', { name: 'Nova contagem' }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('button', { name: 'Salvar contagem' }),
    ).toBeInTheDocument();
  });

  it('ADMIN acessa a aba de políticas de setor', async () => {
    const user = userEvent.setup();
    render(<InventarioPage />);

    await user.click(screen.getByRole('tab', { name: 'Políticas de setor' }));

    expect(await screen.findByText('Estoque seco')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Salvar política' }),
    ).toBeInTheDocument();
  });

  it('COOK só vê agenda cega e contagens, sem políticas, criação ou saldo', async () => {
    const user = userEvent.setup();
    (useAuth as jest.Mock).mockReturnValue({ user: { role: 'COOK' } });
    (useInventorySchedule as jest.Mock).mockReturnValue({
      data: blindSchedule,
      isLoading: false,
      isError: false,
    });
    (useInventoryCounts as jest.Mock).mockReturnValue({
      data: [blindCount],
      isLoading: false,
      isError: false,
    });

    render(<InventarioPage />);

    expect(useInventorySchedule).toHaveBeenCalledWith(
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      'blind',
    );
    expect(screen.getByRole('tab', { name: 'Agenda' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Contagens' })).toBeInTheDocument();
    expect(
      screen.queryByRole('tab', { name: 'Políticas de setor' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Leite')).toBeInTheDocument();
    expect(
      screen.queryByText(/saldo|estoque|esperado|divergência/i),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Contagens' }));
    await waitFor(() =>
      expect(useInventoryCounts).toHaveBeenCalledWith({ view: 'blind' }),
    );
    expect(
      screen.queryByRole('button', { name: 'Nova contagem' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Salvar contagem' }),
    ).not.toBeInTheDocument();
    const card = screen.getByTestId('count-c9');
    expect(within(card).getByText('Diária')).toBeInTheDocument();
    expect(within(card).getByText('Aberta')).toBeInTheDocument();
    expect(within(card).getByText('Contagem cega do bar')).toBeInTheDocument();
    expect(
      within(card).getByRole('link', { name: 'Abrir contagem' }),
    ).toHaveAttribute('href', '/inventario/c9');
  });

  it('bloqueia perfis sem acesso ao inventário', () => {
    (useAuth as jest.Mock).mockReturnValue({ user: { role: 'CASHIER' } });
    render(<InventarioPage />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Acesso restrito ao inventário',
    );
    expect(useInventorySchedule).not.toHaveBeenCalled();
  });

  it('mostra carregamento durante inicialização da autenticação sem alerta de acesso restrito', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isInitializing: true,
      isReady: false,
    });
    render(<InventarioPage />);
    expect(screen.getByText('Carregando...')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(useInventorySchedule).not.toHaveBeenCalled();
  });

  it('redireciona para a contagem criada após sucesso no formulário', async () => {
    const user = userEvent.setup();
    const mockCreate = jest
      .fn()
      .mockResolvedValue({ id: 'count-new', type: 'DAILY' });
    (useCreateCount as jest.Mock).mockReturnValue({
      mutateAsync: mockCreate,
      isPending: false,
    });
    render(<InventarioPage />);

    await user.click(screen.getByRole('tab', { name: 'Contagens' }));
    await user.click(screen.getByRole('button', { name: 'Nova contagem' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('combobox', { name: 'Tipo de contagem' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Diária' }));
    await user.click(
      within(dialog).getByRole('button', { name: 'Salvar contagem' }),
    );

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith('/inventario/count-new'),
    );
  });
});
