import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './auth-context';
import { api } from '@/lib/api';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/lib/api', () => ({ api: { post: jest.fn() } }));

function EmpresasProbe() {
  const { empresas } = useAuth();
  return <div>{empresas.map((e) => e.nome).join(',') || 'vazio'}</div>;
}

function LoginProbe() {
  const { login } = useAuth();
  return <button onClick={() => login('chef@demo.com', 'chef123')}>entrar</button>;
}

function fakeToken(payload: Record<string, unknown>) {
  return `x.${btoa(JSON.stringify(payload))}.y`;
}

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

it('reidrata as empresas do localStorage quando há accessToken', async () => {
  localStorage.setItem(
    'accessToken',
    fakeToken({ sub: 'u1', restaurantId: 'r1', role: 'CHEF', name: 'Chef' }),
  );
  localStorage.setItem(
    'empresas',
    JSON.stringify([{ id: 'r1', nome: 'Portela', role: 'CHEF' }]),
  );

  render(
    <AuthProvider>
      <EmpresasProbe />
    </AuthProvider>,
  );

  await waitFor(() => expect(screen.getByText('Portela')).toBeInTheDocument());
});

it('guarda as empresas no localStorage depois do login', async () => {
  (api.post as jest.Mock).mockResolvedValue({
    data: {
      partialToken: fakeToken({ sub: 'u1' }),
      empresas: [{ id: 'r1', nome: 'Portela', role: 'CHEF' }],
    },
  });

  render(
    <AuthProvider>
      <LoginProbe />
    </AuthProvider>,
  );

  fireEvent.click(screen.getByText('entrar'));
  await waitFor(() =>
    expect(localStorage.getItem('empresas')).toContain('Portela'),
  );
});
