import { extractApiError } from './api-error';

describe('extractApiError', () => {
  it('usa a mensagem string do backend', () => {
    expect(extractApiError({ response: { data: { message: 'Unidades incompatíveis' } } })).toBe('Unidades incompatíveis');
  });
  it('junta mensagens de validação', () => {
    expect(extractApiError({ response: { data: { message: ['a', 'b'] } } })).toBe('a, b');
  });
  it('tem fallback', () => {
    expect(extractApiError(new Error('boom'))).toBe('Não foi possível concluir a operação');
  });
});
