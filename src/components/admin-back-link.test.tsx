import { render, screen, fireEvent } from '@testing-library/react';
import AdminBackLink, { adminBackFallback } from './admin-back-link';
import { usePathname, useRouter } from 'next/navigation';

jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
  useRouter: jest.fn(),
}));

const mockBack = jest.fn();
const mockPush = jest.fn();

const mockHistoryLength = (length: number) => {
  Object.defineProperty(window.history, 'length', {
    configurable: true,
    get: () => length,
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({
    back: mockBack,
    push: mockPush,
  });
  (usePathname as jest.Mock).mockReturnValue('/fichas');
  mockHistoryLength(1);
});

describe('AdminBackLink', () => {
  it('volta para a página anterior quando há histórico', () => {
    (usePathname as jest.Mock).mockReturnValue('/fichas/s1/revisoes/r1');
    mockHistoryLength(2);
    render(<AdminBackLink />);

    fireEvent.click(screen.getByRole('button', { name: '← Voltar' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('usa rota de retorno da ficha ao abrir o editor sem histórico', () => {
    (usePathname as jest.Mock).mockReturnValue('/fichas/s1/revisoes/r1');
    mockHistoryLength(1);
    render(<AdminBackLink />);

    fireEvent.click(screen.getByRole('button', { name: '← Voltar' }));

    expect(mockPush).toHaveBeenCalledWith('/fichas/s1');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('usa a lista de fichas como fallback no detalhe e em nova ficha', () => {
    expect(adminBackFallback('/fichas/s1')).toBe('/fichas');
    expect(adminBackFallback('/fichas/nova')).toBe('/fichas');
  });

  it('usa módulos como fallback na lista de fichas e demais módulos', () => {
    expect(adminBackFallback('/fichas')).toBe('/modulos');
    expect(adminBackFallback('/rendimento')).toBe('/modulos');
  });
});
