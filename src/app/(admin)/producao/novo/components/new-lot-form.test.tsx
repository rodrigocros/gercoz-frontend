import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import NewLotForm from './new-lot-form';
import {
  useApprovedRevisions,
  useCalculateProductionPreview,
  useCreateProductionOrder,
} from '@/hooks/use-production';
import { useRouter } from 'next/navigation';

jest.mock('@/hooks/use-production', () => ({
  useApprovedRevisions: jest.fn(),
  useCalculateProductionPreview: jest.fn(),
  useCreateProductionOrder: jest.fn(),
}));

jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));

const mockPush = jest.fn();
const mockPreview = jest.fn();
const mockCreate = jest.fn();

const revisions = [
  {
    id: 'rev-1',
    revisionNumber: 1,
    sheetId: 'sheet-1',
    sheet: { id: 'sheet-1', code: 'PROT-001', name: 'Peito de frango' },
    yieldWeight: 3.6,
    yieldUnit: 'KG',
    standardPortion: 150,
    portionUnit: 'G',
    plannedPortions: 24,
    leftoverPolicy: 'ALL_TO_PORTIONS',
    approvedAt: '2026-12-12T00:00:00.000Z',
    outputs: [
      {
        id: 'so-1',
        itemId: 'item-1',
        itemName: 'Peito de frango desfiado',
        unit: 'KG',
        plannedQuantity: 3.6,
        isPrimary: true,
        isByproduct: false,
        specificUnitCost: 0,
        allocationValue: null,
        sortOrder: 0,
        item: {
          id: 'item-1',
          name: 'Peito de frango desfiado',
          unit: 'KG',
          canProduce: true,
          canSell: true,
          salePrice: 30,
        },
      },
    ],
  },
  {
    id: 'rev-2',
    revisionNumber: 1,
    sheetId: 'sheet-2',
    sheet: { id: 'sheet-2', code: 'SIM-001', name: 'Ficha simulação' },
    yieldWeight: 1,
    yieldUnit: 'KG',
    standardPortion: null,
    portionUnit: 'G',
    plannedPortions: null,
    leftoverPolicy: 'ALL_TO_PORTIONS',
    approvedAt: '2026-12-12T00:00:00.000Z',
    outputs: [],
  },
];

type User = ReturnType<typeof userEvent.setup>;

const selectRevision = async (user: User) => {
  await user.click(screen.getByRole('combobox', { name: 'Revisão aprovada' }));
  await user.click(
    await screen.findByRole('option', {
      name: 'PROT-001 · Peito de frango — rev. 1',
    }),
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  (useApprovedRevisions as jest.Mock).mockReturnValue({ data: revisions });
  (useCalculateProductionPreview as jest.Mock).mockReturnValue({
    mutateAsync: mockPreview,
  });
  (useCreateProductionOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockCreate,
    isPending: false,
  });
});

describe('NewLotForm', () => {
  it('valida código e meta antes de criar', async () => {
    const user = userEvent.setup();
    render(<NewLotForm />);
    await user.clear(screen.getByLabelText('Código do lote'));
    await user.click(screen.getByRole('button', { name: 'Criar lote' }));
    expect(await screen.findByText('Informe o código do lote')).toBeInTheDocument();
    expect(screen.getByText('Escolha a revisão aprovada')).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('calcula a prévia de compra com a meta em porções', async () => {
    mockPreview.mockResolvedValue({
      targetUseful: 4.5, usefulWeight: 4.5, scale: 1.25,
      yieldMode: 'FORMULATION', yieldWeight: 3.6, yieldUnit: 'KG',
      standardPortion: 150, portionUnit: 'G', plannedPortions: 30,
      leftover: 0, leftoverValue: 0, costTotal: 10, costComplete: true,
      costPerKgUseful: 10 / 4.5, costAssignedToPortions: 10,
      costPerPortion: 0.4, packagingCost: 0, otherCosts: 0,
      purchaseNeeds: [
        { ingredientId: 'ing-1', ingredientName: 'Farinha', quantity: 2.5, unit: 'KG' },
      ],
      missingPrices: [], items: [],
    });
    const user = userEvent.setup();
    render(<NewLotForm />);
    await selectRevision(user);
    await user.clear(screen.getByLabelText('Porções'));
    await user.type(screen.getByLabelText('Porções'), '30');
    await user.click(
      screen.getByRole('button', { name: 'Calcular consumo previsto' }),
    );
    expect(mockPreview).toHaveBeenCalledWith({
      revisionId: 'rev-1',
      plannedPortions: 30,
    });
    expect(await screen.findByText('Farinha')).toBeInTheDocument();
    expect(screen.getByText('2,5 kg')).toBeInTheDocument();
  });

  it('cria o lote e navega para a bancada', async () => {
    mockCreate.mockResolvedValue({ id: 'o1' });
    const user = userEvent.setup();
    render(<NewLotForm />);
    await selectRevision(user);
    await user.clear(screen.getByLabelText('Porções'));
    await user.type(screen.getByLabelText('Porções'), '30');
    await user.click(screen.getByRole('button', { name: 'Criar lote' }));
    expect(mockCreate).toHaveBeenCalledWith({
      code: expect.stringMatching(/^LOTE-\d{8}-\d{4}$/),
      sheetRevisionId: 'rev-1',
      plannedPortions: 30,
    });
    expect(mockPush).toHaveBeenCalledWith('/producao/o1');
  });

  it('mostra a mensagem do backend quando a criação falha', async () => {
    mockCreate.mockRejectedValue({
      response: { data: { message: 'Revisão não aprovada' } },
    });
    const user = userEvent.setup();
    render(<NewLotForm />);
    await selectRevision(user);
    await user.type(screen.getByLabelText('Porções'), '30');
    await user.click(screen.getByRole('button', { name: 'Criar lote' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Revisão não aprovada',
    );
  });

  it('não lista revisão aprovada sem SKU de saída', async () => {
    const user = userEvent.setup();
    render(<NewLotForm />);
    await user.click(screen.getByRole('combobox', { name: 'Revisão aprovada' }));
    expect(
      await screen.findByRole('option', {
        name: 'PROT-001 · Peito de frango — rev. 1',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('option', {
        name: 'SIM-001 · Ficha simulação — rev. 1',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Revisões sem SKU de saída não abrem lote/),
    ).toBeInTheDocument();
  });

  it('mostra estado vazio quando nenhuma revisão tem saída', () => {
    (useApprovedRevisions as jest.Mock).mockReturnValue({
      data: [revisions[1]],
    });
    render(<NewLotForm />);
    expect(
      screen.getByText(/Nenhuma revisão aprovada com SKU de saída/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Criar lote' })).toBeDisabled();
  });

  it('exibe as saídas planejadas e o custo estimado da revisão', async () => {
    mockPreview.mockResolvedValue({
      targetUseful: 4.5,
      usefulWeight: 4.5,
      scale: 1.25,
      yieldMode: 'FORMULATION',
      yieldWeight: 3.6,
      yieldUnit: 'KG',
      standardPortion: 150,
      portionUnit: 'G',
      plannedPortions: 30,
      leftover: 0,
      leftoverValue: 0,
      costTotal: 45,
      costComplete: true,
      costPerKgUseful: 10,
      costAssignedToPortions: 45,
      costPerPortion: 1.5,
      packagingCost: 0,
      otherCosts: 0,
      purchaseNeeds: [],
      missingPrices: [],
      items: [],
      outputs: [
        {
          sheetOutputId: 'so-1',
          itemId: 'item-1',
          plannedQuantity: 4.5,
          unit: 'KG',
          isPrimary: true,
          isByproduct: false,
          specificUnitCost: 0,
          allocationValue: null,
          sortOrder: 0,
        },
      ],
    });
    const user = userEvent.setup();
    render(<NewLotForm />);
    await selectRevision(user);
    expect(
      screen.getByRole('heading', { name: 'Saídas planejadas' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Peito de frango desfiado')).toBeInTheDocument();
    expect(screen.getByText('3,6 kg')).toBeInTheDocument();
    expect(screen.getByText('Principal')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Porções'), '30');
    const previewButton = screen.getByRole('button', {
      name: 'Calcular consumo previsto',
    });
    await user.click(previewButton);
    expect((await screen.findAllByText('4,5 kg')).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/R\$ 45,00/).length).toBeGreaterThanOrEqual(1);
  });

  it('mostra custo estimado distinto por saída nas saídas planejadas e na prévia', async () => {
    const twoOutputsRevision = {
      ...revisions[0],
      outputs: [
        revisions[0].outputs[0],
        {
          id: 'so-2',
          itemId: 'item-2',
          itemName: 'Caldo',
          unit: 'L',
          plannedQuantity: 1.2,
          isPrimary: false,
          isByproduct: true,
          specificUnitCost: 0,
          allocationValue: 5,
          sortOrder: 1,
          item: {
            id: 'item-2',
            name: 'Caldo',
            unit: 'L',
            canProduce: true,
            canSell: true,
            salePrice: 12,
          },
        },
      ],
    };
    (useApprovedRevisions as jest.Mock).mockReturnValue({
      data: [twoOutputsRevision],
    });
    mockPreview.mockResolvedValue({
      targetUseful: 4.5,
      usefulWeight: 4.5,
      scale: 1.25,
      yieldMode: 'FORMULATION',
      yieldWeight: 3.6,
      yieldUnit: 'KG',
      standardPortion: 150,
      portionUnit: 'G',
      plannedPortions: 30,
      leftover: 0,
      leftoverValue: 0,
      costTotal: 48,
      costComplete: true,
      costPerKgUseful: 10,
      costAssignedToPortions: 48,
      costPerPortion: 1.6,
      packagingCost: 0,
      otherCosts: 0,
      purchaseNeeds: [],
      missingPrices: [],
      items: [],
      outputs: [
        {
          sheetOutputId: 'so-1',
          itemId: 'item-1',
          plannedQuantity: 4.5,
          unit: 'KG',
          isPrimary: true,
          isByproduct: false,
          specificUnitCost: 0,
          allocationValue: null,
          sortOrder: 0,
          estimatedCost: 36,
          estimatedUnitCost: 8,
        },
        {
          sheetOutputId: 'so-2',
          itemId: 'item-2',
          plannedQuantity: 1.5,
          unit: 'L',
          isPrimary: false,
          isByproduct: true,
          specificUnitCost: 0,
          allocationValue: 5,
          sortOrder: 1,
          estimatedCost: 12,
          estimatedUnitCost: 8,
        },
      ],
    });
    const user = userEvent.setup();
    render(<NewLotForm />);
    await user.click(screen.getByRole('combobox', { name: 'Revisão aprovada' }));
    await user.click(
      await screen.findByRole('option', {
        name: 'PROT-001 · Peito de frango — rev. 1',
      }),
    );
    await user.type(screen.getByLabelText('Porções'), '30');
    await user.click(
      screen.getByRole('button', { name: 'Calcular consumo previsto' }),
    );
    expect(
      (
        await screen.findAllByText(
          'Custo estimado: R$ 36,00 · R$ 8,00 / kg',
        )
      ).length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      (
        await screen.findAllByText(
          'Custo estimado: R$ 12,00 · R$ 8,00 / l',
        )
      ).length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Caldo').length).toBeGreaterThanOrEqual(2);
  });
});
