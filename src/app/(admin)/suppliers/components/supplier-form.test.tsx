import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SupplierForm from './supplier-form';
import {
  useCreateSupplier,
  useUpdateSupplier,
  useSetSupplierHomologation,
  useAddSupplierLicense,
  useUpdateSupplierLicense,
  useDeleteSupplierLicense,
} from '@/hooks/use-suppliers';
import { useAuth } from '@/contexts/auth-context';

jest.mock('@/hooks/use-suppliers', () => ({
  useCreateSupplier: jest.fn(),
  useUpdateSupplier: jest.fn(),
  useSetSupplierHomologation: jest.fn(),
  useAddSupplierLicense: jest.fn(),
  useUpdateSupplierLicense: jest.fn(),
  useDeleteSupplierLicense: jest.fn(),
}));

jest.mock('@/contexts/auth-context', () => ({
  useAuth: jest.fn(),
}));

const mockCreate = { mutateAsync: jest.fn().mockResolvedValue({}) };
const mockUpdate = { mutateAsync: jest.fn().mockResolvedValue({}) };
const mockSetHomologation = { mutateAsync: jest.fn().mockResolvedValue({}) };
const mockAddLicense = { mutateAsync: jest.fn().mockResolvedValue({}) };
const mockUpdateLicense = { mutateAsync: jest.fn().mockResolvedValue({}) };
const mockDeleteLicense = { mutateAsync: jest.fn().mockResolvedValue({}) };

beforeEach(() => {
  jest.clearAllMocks();
  mockCreate.mutateAsync.mockResolvedValue({});
  mockUpdate.mutateAsync.mockResolvedValue({});
  mockSetHomologation.mutateAsync.mockResolvedValue({});
  (useCreateSupplier as jest.Mock).mockReturnValue(mockCreate);
  (useUpdateSupplier as jest.Mock).mockReturnValue(mockUpdate);
  (useSetSupplierHomologation as jest.Mock).mockReturnValue(
    mockSetHomologation,
  );
  (useAddSupplierLicense as jest.Mock).mockReturnValue(mockAddLicense);
  (useUpdateSupplierLicense as jest.Mock).mockReturnValue(mockUpdateLicense);
  (useDeleteSupplierLicense as jest.Mock).mockReturnValue(mockDeleteLicense);
  (useAuth as jest.Mock).mockReturnValue({
    user: { userId: 'u1', restaurantId: 'r1', role: 'ADMIN', name: 'Admin' },
  });
});

const baseSupplier = {
  id: 'sup-1',
  name: 'Fornecedor A',
  contactName: 'Ana',
  address: 'Rua das Flores, 100',
  state: 'SP',
  city: 'Campinas',
  country: 'Brasil',
  isActive: true,
  homologationStatus: 'PENDING' as const,
  licenses: [],
};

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


describe('SupplierForm — homologação e dados fiscais', () => {
  it('renderiza seções e campos fiscais', () => {
    render(<SupplierForm supplier={baseSupplier} onSuccess={jest.fn()} />);

    expect(
      screen.getByRole('heading', { name: 'Dados cadastrais' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Homologação' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Licenças' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Regime tributário')).toBeInTheDocument();
    expect(screen.getByLabelText('Inscrição estadual')).toBeInTheDocument();
    expect(screen.getByLabelText('Inscrição municipal')).toBeInTheDocument();
    expect(screen.getByLabelText('CNAE')).toBeInTheDocument();
    expect(screen.getByLabelText('Condições de pagamento')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Prazo de entrega (dias)'),
    ).toBeInTheDocument();
  });

  it('envia regime tributário e prazo de entrega como número', async () => {
    const user = userEvent.setup();
    render(<SupplierForm supplier={baseSupplier} onSuccess={jest.fn()} />);

    await user.click(screen.getByRole('combobox', { name: 'Regime tributário' }));
    await user.click(await screen.findByRole('option', { name: 'Simples Nacional' }));
    fireEvent.change(screen.getByLabelText('Inscrição estadual'), {
      target: { value: '123456' },
    });
    fireEvent.change(screen.getByLabelText('Prazo de entrega (dias)'), {
      target: { value: '3' },
    });
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    await waitFor(() =>
      expect(mockUpdate.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'sup-1',
          taxRegime: 'SIMPLES_NACIONAL',
          stateRegistration: '123456',
          deliveryLeadTimeDays: 3,
        }),
      ),
    );
  });

  it('valida prazo de entrega como número inteiro não negativo', async () => {
    render(<SupplierForm supplier={baseSupplier} onSuccess={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('Prazo de entrega (dias)'), {
      target: { value: '-1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    expect(
      await screen.findByText('Prazo de entrega deve ser um número inteiro'),
    ).toBeInTheDocument();
    expect(mockUpdate.mutateAsync).not.toHaveBeenCalled();
  });

  it('mostra botões de homologação só para ADMIN', () => {
    render(<SupplierForm supplier={baseSupplier} onSuccess={jest.fn()} />);
    expect(
      screen.getByRole('button', { name: 'Homologar' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bloquear' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Voltar para em análise' }),
    ).toBeInTheDocument();
  });

  it('CHEF não vê botões de homologação', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { userId: 'u2', restaurantId: 'r1', role: 'CHEF', name: 'Chef' },
    });
    render(<SupplierForm supplier={baseSupplier} onSuccess={jest.fn()} />);

    expect(screen.queryByRole('button', { name: 'Homologar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bloquear' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Voltar para em análise' }),
    ).not.toBeInTheDocument();
  });

  it('clicar em Homologar chama a mutação com APPROVED', async () => {
    render(<SupplierForm supplier={baseSupplier} onSuccess={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Homologar' }));

    await waitFor(() =>
      expect(mockSetHomologation.mutateAsync).toHaveBeenCalledWith({
        id: 'sup-1',
        status: 'APPROVED',
      }),
    );
  });

  it('exibe erro do servidor ao homologar em alerta', async () => {
    mockSetHomologation.mutateAsync.mockRejectedValueOnce({
      response: {
        data: { message: 'Informe um CNPJ ou CPF válido antes de homologar' },
      },
    });
    render(<SupplierForm supplier={baseSupplier} onSuccess={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Homologar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Informe um CNPJ ou CPF válido antes de homologar',
    );
  });

  it('erro de documento do servidor fica no campo documento', async () => {
    mockUpdate.mutateAsync.mockRejectedValueOnce({
      response: {
        data: {
          message: 'Dados inválidos',
          fieldErrors: { document: 'CNPJ inválido' },
        },
      },
    });
    render(<SupplierForm supplier={baseSupplier} onSuccess={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    expect(await screen.findByText('CNPJ inválido')).toBeInTheDocument();
    expect(screen.getByLabelText('CNPJ/CPF')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('mostra licenças só no modo edição', () => {
    const { rerender } = render(<SupplierForm onSuccess={jest.fn()} />);
    expect(
      screen.queryByRole('button', { name: 'Adicionar licença' }),
    ).not.toBeInTheDocument();

    rerender(<SupplierForm supplier={baseSupplier} onSuccess={jest.fn()} />);
    expect(
      screen.getByRole('button', { name: 'Adicionar licença' }),
    ).toBeInTheDocument();
  });
});
