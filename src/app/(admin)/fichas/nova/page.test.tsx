import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import NovaFichaPage from './page';
import {
  useCreateTechnicalSheet,
  useTechnicalSheet,
  useTechnicalSheetRevision,
} from '@/hooks/use-technical-sheets';
import { useRouter, useSearchParams } from 'next/navigation';

jest.mock('@/hooks/use-technical-sheets');
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

const mockPush = jest.fn();
const mockCreate = jest.fn();

const approved = {
  id: 'r1', revisionNumber: 1, status: 'APPROVED', yieldWeight: 3.6, yieldUnit: 'KG',
  standardPortion: 150, portionUnit: 'G', plannedPortions: 24, leftoverPolicy: 'ALL_TO_PORTIONS',
  packagingCost: null, otherCosts: null,
  allocationMethod: 'ECONOMIC_VALUE',
  outputs: [{
    id: 'o1', revisionId: 'r1', itemId: 'prod-1', plannedQuantity: 3.6,
    unit: 'KG', isPrimary: true, isByproduct: false, specificUnitCost: 0,
    allocationValue: 12, sortOrder: 0, notes: null,
  }],
  items: [], steps: [], allergens: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(''));
  (useCreateTechnicalSheet as jest.Mock).mockReturnValue({ mutateAsync: mockCreate, isPending: false });
  (useTechnicalSheet as jest.Mock).mockReturnValue({ data: undefined });
  (useTechnicalSheetRevision as jest.Mock).mockReturnValue({ data: undefined });
});

describe('NovaFichaPage', () => {
  it('mantém o cabeçalho da ficha técnica durante o cadastro', () => {
    render(<NovaFichaPage />);
    expect(screen.getByRole('heading', { name: 'Nova ficha' })).toBeInTheDocument();
    expect(screen.getByText('Ficha técnica')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Código'), { target: { value: 'PROT-002' } });
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Molho' } });
    fireEvent.change(screen.getByLabelText('Setor'), { target: { value: 'Cozinha' } });

    expect(screen.getByRole('heading', { name: 'PROT-002' })).toBeInTheDocument();
    expect(screen.getByText('Molho')).toBeInTheDocument();
    expect(screen.getByText('Setor: Cozinha')).toBeInTheDocument();
  });

  it('cria ficha do zero e abre o editor da primeira revisão', async () => {
    mockCreate.mockResolvedValueOnce({ id: 's9', revisions: [{ id: 'r9' }] });
    render(<NovaFichaPage />);
    fireEvent.change(screen.getByLabelText('Código'), { target: { value: 'PROT-002' } });
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Molho' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar ficha' }));
    await waitFor(() =>
      expect(mockCreate).toHaveBeenCalledWith({
        code: 'PROT-002',
        name: 'Molho',
        revision: {
          allocationMethod: 'WEIGHT_OR_QUANTITY',
          outputs: [],
        },
      }),
    );
    expect(mockPush).toHaveBeenCalledWith('/fichas/s9/revisoes/r9');
  });

  it('copia a última revisão aprovada quando vem ?copiar=', async () => {
    (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams('copiar=s1'));
    (useTechnicalSheet as jest.Mock).mockReturnValue({
      data: {
        id: 's1', code: 'PROT-001', name: 'Peito de frango desfiado',
        revisions: [{ id: 'r2', revisionNumber: 2, status: 'DRAFT' }, approved],
      },
    });
    (useTechnicalSheetRevision as jest.Mock).mockReturnValue({ data: approved });
    mockCreate.mockResolvedValueOnce({ id: 's9', revisions: [{ id: 'r9' }] });

    render(<NovaFichaPage />);
    await waitFor(() => expect(screen.getByLabelText('Código')).toHaveValue('PROT-001-COPIA'));
    fireEvent.click(screen.getByRole('button', { name: 'Criar ficha' }));
    await waitFor(() =>
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'PROT-001-COPIA',
          name: 'Peito de frango desfiado (cópia)',
          revision: expect.objectContaining({
            allocationMethod: 'ECONOMIC_VALUE',
            outputs: [
              expect.objectContaining({
                itemId: 'prod-1',
                plannedQuantity: 3.6,
                unit: 'KG',
                isPrimary: true,
                allocationValue: 12,
              }),
            ],
          }),
        }),
      ),
    );
    expect((useTechnicalSheetRevision as jest.Mock)).toHaveBeenLastCalledWith('s1', 'r1');
  });
});
