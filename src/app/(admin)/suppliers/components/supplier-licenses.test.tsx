import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SupplierLicenses from './supplier-licenses';
import {
  useAddSupplierLicense,
  useUpdateSupplierLicense,
  useDeleteSupplierLicense,
} from '@/hooks/use-suppliers';

jest.mock('@/hooks/use-suppliers', () => ({
  useAddSupplierLicense: jest.fn(),
  useUpdateSupplierLicense: jest.fn(),
  useDeleteSupplierLicense: jest.fn(),
}));

const mockAdd = { mutateAsync: jest.fn().mockResolvedValue({}) };
const mockUpdate = { mutateAsync: jest.fn().mockResolvedValue({}) };
const mockDelete = { mutateAsync: jest.fn().mockResolvedValue({}) };

const licenses = [
  {
    id: 'lic-1',
    name: 'Alvará de funcionamento',
    number: '123',
    issuedAt: '2020-01-01T12:00:00.000Z',
    expiresAt: '2020-01-10T12:00:00.000Z',
    attachmentUrl: 'https://exemplo.com/alvara.pdf',
    notes: null,
  },
  {
    id: 'lic-2',
    name: 'Licença ambiental',
    number: null,
    issuedAt: null,
    expiresAt: '2099-12-31T12:00:00.000Z',
    attachmentUrl: null,
    notes: null,
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  (useAddSupplierLicense as jest.Mock).mockReturnValue(mockAdd);
  (useUpdateSupplierLicense as jest.Mock).mockReturnValue(mockUpdate);
  (useDeleteSupplierLicense as jest.Mock).mockReturnValue(mockDelete);
});

describe('SupplierLicenses', () => {
  it('lista licenças com nome, número, validade, selo Vencida e link do anexo', () => {
    render(<SupplierLicenses supplierId="sup-1" licenses={licenses} />);

    expect(screen.getByText('Alvará de funcionamento')).toBeInTheDocument();
    expect(screen.getByText('123')).toBeInTheDocument();
    expect(screen.getByText(/10\/01\/2020/)).toBeInTheDocument();
    expect(screen.getByText('Vencida')).toBeInTheDocument();
    expect(screen.getByText('Licença ambiental')).toBeInTheDocument();
    expect(screen.getByText(/31\/12\/2099/)).toBeInTheDocument();
    expect(screen.getAllByText('Vencida')).toHaveLength(1);
    const link = screen.getByRole('link', { name: 'Abrir anexo' });
    expect(link).toHaveAttribute('href', 'https://exemplo.com/alvara.pdf');
  });

  it('adiciona licença enviando nome, número, datas e link', async () => {
    render(<SupplierLicenses supplierId="sup-1" licenses={[]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar licença' }));
    fireEvent.change(screen.getByLabelText('Nome da licença'), {
      target: { value: 'Certidão negativa' },
    });
    fireEvent.change(screen.getByLabelText('Número'), {
      target: { value: '456' },
    });
    fireEvent.change(screen.getByLabelText('Emissão'), {
      target: { value: '2026-01-05' },
    });
    fireEvent.change(screen.getByLabelText('Validade'), {
      target: { value: '2026-12-31' },
    });
    fireEvent.change(screen.getByLabelText('Link do anexo'), {
      target: { value: 'https://exemplo.com/certidao.pdf' },
    });
    fireEvent.change(screen.getByLabelText('Observações'), {
      target: { value: 'Renovar em dezembro' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar licença' }));

    await waitFor(() =>
      expect(mockAdd.mutateAsync).toHaveBeenCalledWith({
        supplierId: 'sup-1',
        name: 'Certidão negativa',
        number: '456',
        issuedAt: '2026-01-05',
        expiresAt: '2026-12-31',
        attachmentUrl: 'https://exemplo.com/certidao.pdf',
        notes: 'Renovar em dezembro',
      }),
    );
  });

  it('remover chama o hook de exclusão', async () => {
    render(<SupplierLicenses supplierId="sup-1" licenses={licenses} />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Remover' })[0]);

    await waitFor(() =>
      expect(mockDelete.mutateAsync).toHaveBeenCalledWith({
        supplierId: 'sup-1',
        licenseId: 'lic-1',
      }),
    );
  });

  it('editar pré-preenche a licença e envia atualização', async () => {
    render(<SupplierLicenses supplierId="sup-1" licenses={licenses} />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Editar' })[0]);
    expect(screen.getByLabelText('Nome da licença')).toHaveValue(
      'Alvará de funcionamento',
    );
    fireEvent.change(screen.getByLabelText('Nome da licença'), {
      target: { value: 'Alvará atualizado' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar licença' }));

    await waitFor(() =>
      expect(mockUpdate.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          supplierId: 'sup-1',
          licenseId: 'lic-1',
          name: 'Alvará atualizado',
        }),
      ),
    );
  });

  it('exibe erro do servidor em alerta', async () => {
    mockAdd.mutateAsync.mockRejectedValueOnce({
      response: { data: { message: 'Link do anexo inválido' } },
    });
    render(<SupplierLicenses supplierId="sup-1" licenses={[]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar licença' }));
    fireEvent.change(screen.getByLabelText('Nome da licença'), {
      target: { value: 'Alvará' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar licença' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Link do anexo inválido',
    );
  });
});
