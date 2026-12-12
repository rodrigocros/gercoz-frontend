import { formatBRL, formatQuantity, parseDecimal } from './number';

describe('parseDecimal', () => {
  it('aceita vírgula e ponto', () => {
    expect(parseDecimal('1,25')).toBe(1.25);
    expect(parseDecimal('1.25')).toBe(1.25);
    expect(parseDecimal('3')).toBe(3);
  });
  it('retorna undefined para vazio ou inválido', () => {
    expect(parseDecimal('')).toBeUndefined();
    expect(parseDecimal('abc')).toBeUndefined();
  });
});

describe('formatBRL / formatQuantity', () => {
  it('formata dinheiro e quantidade', () => {
    expect(formatBRL(72)).toBe('R$ 72,00');
    expect(formatBRL(null)).toBe('—');
    expect(formatQuantity(3.6, 'KG')).toBe('3,6 kg');
    expect(formatQuantity(150, 'G')).toBe('150 g');
    expect(formatQuantity(2, 'UN')).toBe('2 un');
  });
});
