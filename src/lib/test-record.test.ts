import { isTestRecord } from './test-record';

describe('isTestRecord', () => {
  it('identifica registros com prefixo TESTE sem diferenciar caixa', () => {
    expect(isTestRecord('TESTE Pizza')).toBe(true);
    expect(isTestRecord('  teste_calabresa')).toBe(true);
    expect(isTestRecord(null, 'teste ficha')).toBe(true);
  });

  it('não marca registros normais ou prefixos parecidos', () => {
    expect(isTestRecord('Pizza Margherita')).toBe(false);
    expect(isTestRecord('TEST', 'MINHA TESTE')).toBe(false);
    expect(isTestRecord(null, undefined)).toBe(false);
  });
});
