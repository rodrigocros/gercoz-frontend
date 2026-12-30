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

function SwitchProbe() {
  const { switchEmpresa } = useAuth();
  return <button onClick={switchEmpresa}>trocar</button>;
}

function PartialProbe() {
  const { partialToken } = useAuth();
  return <div>{partialToken ?? 'sem-partial'}</div>;
}

function InitProbe() {
  const { isInitializing, isReady } = useAuth();
  return (
    <div>
      {isInitializing ? 'inicializando' : 'pronto'}-{isReady ? 'ready' : 'not-ready'}
    </div>
  );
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

it('reidrata as empresas do localStorage quando só há partialToken', async () => {
  localStorage.setItem(
    'partialToken',
    fakeToken({ sub: 'u1', name: 'Chef', type: 'partial' }),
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

it('reidrata o partialToken mesmo quando há accessToken', async () => {
  const partial = fakeToken({ sub: 'u1', name: 'Chef', type: 'partial' });
  localStorage.setItem(
    'accessToken',
    fakeToken({ sub: 'u1', restaurantId: 'r1', role: 'CHEF', name: 'Chef' }),
  );
  localStorage.setItem('partialToken', partial);

  render(
    <AuthProvider>
      <PartialProbe />
    </AuthProvider>,
  );

  await waitFor(() => expect(screen.getByText(partial)).toBeInTheDocument());
});

it('manda o accessToken capturado no logout do trocar empresa', async () => {
  const access = fakeToken({
    sub: 'u1',
    restaurantId: 'r1',
    role: 'CHEF',
    name: 'Chef',
  });
  localStorage.setItem('accessToken', access);
  localStorage.setItem('refreshToken', 'rt-1');
  (api.post as jest.Mock).mockResolvedValue({ data: {} });

  render(
    <AuthProvider>
      <SwitchProbe />
    </AuthProvider>,
  );

  fireEvent.click(screen.getByText('trocar'));

  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith(
      '/auth/logout',
      { token: 'rt-1' },
      { headers: { Authorization: `Bearer ${access}` } },
    ),
  );
});

it('marca a inicialização como concluída após restaurar a sessão', async () => {
  render(
    <AuthProvider>
      <InitProbe />
    </AuthProvider>,
  );

  await waitFor(() =>
    expect(screen.getByText('pronto-ready')).toBeInTheDocument(),
  );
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
