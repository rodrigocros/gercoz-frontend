import { render, screen, fireEvent } from '@testing-library/react';
import SupplierForm from './supplier-form';
import { useCreateSupplier, useUpdateSupplier } from '@/hooks/use-suppliers';

jest.mock('@/hooks/use-suppliers', () => ({
  useCreateSupplier: jest.fn(),
  useUpdateSupplier: jest.fn(),
}));

const mockCreate = { mutateAsync: jest.fn().mockResolvedValue({}) };
const mockUpdate = { mutateAsync: jest.fn().mockResolvedValue({}) };

beforeEach(() => {
  jest.clearAllMocks();
  (useCreateSupplier as jest.Mock).mockReturnValue(mockCreate);
  (useUpdateSupplier as jest.Mock).mockReturnValue(mockUpdate);
});

describe('SupplierForm', () => {
  it('mostra país Brasil preenchido e desabilitado', () => {
    render(<SupplierForm onSuccess={jest.fn()} />);

    const country = screen.getByLabelText('País');
    expect(country).toHaveValue('Brasil');
    expect(country).toBeDisabled();

    const hidden = document.querySelector(
      'input[type="hidden"][name="country"]'
    ) as HTMLInputElement;
    expect(hidden).not.toBeNull();
    expect(hidden.value).toBe('Brasil');
  });

  it('bloqueia salvar sem nome/contato/endereço/estado/cidade e não chama a API', async () => {
    render(<SupplierForm onSuccess={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    expect(await screen.findByText('Nome obrigatório')).toBeInTheDocument();
    expect(screen.getByText('Contato obrigatório')).toBeInTheDocument();
    expect(screen.getByText('Endereço obrigatório')).toBeInTheDocument();
    expect(screen.getByText('Estado obrigatório')).toBeInTheDocument();
    expect(screen.getByText('Cidade obrigatória')).toBeInTheDocument();

    expect(mockCreate.mutateAsync).not.toHaveBeenCalled();
    expect(mockUpdate.mutateAsync).not.toHaveBeenCalled();
  });

  it('no modo edição mostra estado e cidade do fornecedor', () => {
    const supplier = {
      id: '1',
      name: 'Fornecedor A',
      contactName: 'Ana',
      address: 'Rua das Flores, 100',
      state: 'SP',
      city: 'Campinas',
      country: 'Brasil',
      isActive: true,
    };

    render(<SupplierForm supplier={supplier} onSuccess={jest.fn()} />);

    expect(screen.getByRole('combobox', { name: 'Estado' })).toHaveTextContent(
      'São Paulo'
    );
    expect(screen.getByRole('combobox', { name: 'Cidade' })).toHaveTextContent(
      'Campinas'
    );
  });

  it('cidade fica desabilitada até escolher um estado', () => {
    render(<SupplierForm onSuccess={jest.fn()} />);

    expect(screen.getByRole('combobox', { name: 'Cidade' })).toBeDisabled();
  });


  it('marca campos obrigatórios com asterisco e aria-invalid no erro', async () => {
    render(<SupplierForm onSuccess={jest.fn()} />);
    expect(screen.getByText('Nome').parentElement).toHaveTextContent('*');
    expect(screen.getByText('Contato').parentElement).toHaveTextContent('*');

    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));
    expect(await screen.findByText('Nome obrigatório')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('exibe erros de campo devolvidos pelo servidor', async () => {
    const supplier = {
      id: '1',
      name: 'Fornecedor A',
      contactName: 'Ana',
      address: 'Rua das Flores, 100',
      state: 'SP',
      city: 'Campinas',
      country: 'Brasil',
      isActive: true,
    };
    mockUpdate.mutateAsync.mockRejectedValueOnce({
      response: {
        data: {
          message: 'Dados inválidos',
          fieldErrors: { name: 'Nome já cadastrado' },
        },
      },
    });
    render(<SupplierForm supplier={supplier} onSuccess={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    expect(await screen.findByText('Nome já cadastrado')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });
});
