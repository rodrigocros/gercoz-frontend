import {
  formatQuantityInput,
  isFractionalUnit,
  quantityStep,
  roundQuantity,
  SEM_SALDO_MESSAGE,
  validateSaleQuantity,
} from './sale-quantity';

describe('sale-quantity', () => {
  describe('validateSaleQuantity', () => {
    it('rejects empty input', () => {
      expect(validateSaleQuantity('', 'UN', 10)).toEqual({
        error: 'Informe uma quantidade válida',
      });
      expect(validateSaleQuantity('   ', 'KG', 10)).toEqual({
        error: 'Informe uma quantidade válida',
      });
    });

    it('rejects malformed thousands/grouped input like "1.234,5"', () => {
      expect(validateSaleQuantity('1.234,5', 'KG', 10)).toEqual({
        error: 'Informe uma quantidade válida',
      });
    });

    it('rejects zero and negative quantities', () => {
      expect(validateSaleQuantity('0', 'UN', 10)).toEqual({
        error: 'Quantidade deve ser maior que zero',
      });
      expect(validateSaleQuantity('-1', 'KG', 10)).toEqual({
        error: 'Quantidade deve ser maior que zero',
      });
    });

    it('rejects fractional quantity for UN items', () => {
      expect(validateSaleQuantity('1,5', 'UN', 10)).toEqual({
        error: 'Quantidade deve ser inteira para itens vendidos por unidade',
      });
      expect(validateSaleQuantity('1.5', 'UN', 10)).toEqual({
        error: 'Quantidade deve ser inteira para itens vendidos por unidade',
      });
    });

    it('accepts UN integers including decimal zero notation', () => {
      expect(validateSaleQuantity('2', 'UN', 10)).toEqual({ quantity: 2 });
      expect(validateSaleQuantity('1.0', 'UN', 10)).toEqual({ quantity: 1 });
    });

    it('rejects quantities with more than 3 decimal places (0.0001)', () => {
      expect(validateSaleQuantity('0.0001', 'KG', 10)).toEqual({
        error: 'Quantidade deve ter no máximo 3 casas decimais',
      });
      expect(validateSaleQuantity('1,2345', 'KG', 10)).toEqual({
        error: 'Quantidade deve ter no máximo 3 casas decimais',
      });
    });

    it('accepts up to 3 decimal places with comma or dot', () => {
      expect(validateSaleQuantity('1.234', 'KG', 10)).toEqual({ quantity: 1.234 });
      expect(validateSaleQuantity('1,235', 'KG', 10)).toEqual({ quantity: 1.235 });
      expect(validateSaleQuantity('0.5', 'KG', 10)).toEqual({ quantity: 0.5 });
    });

    it('rounds to 3 decimals consistently', () => {
      expect(roundQuantity(1.23449)).toBe(1.234);
      expect(roundQuantity(1.2345)).toBe(1.235);
      expect(roundQuantity(0.1 + 0.2)).toBe(0.3);
    });

    it('rejects quantities above available stock with exact warning', () => {
      expect(validateSaleQuantity('2.5', 'KG', 2.499)).toEqual({
        error: SEM_SALDO_MESSAGE,
      });
      expect(validateSaleQuantity('2.500', 'KG', 2.5)).toEqual({ quantity: 2.5 });
      expect(SEM_SALDO_MESSAGE).toBe('Sem saldo: produza ou registre entrada');
    });
  });

  describe('formatQuantityInput', () => {
    it('formats using comma and up to 3 decimals', () => {
      expect(formatQuantityInput(1.25)).toBe('1,25');
      expect(formatQuantityInput(0.5)).toBe('0,5');
      expect(formatQuantityInput(1)).toBe('1');
      expect(formatQuantityInput(1.2349)).toBe('1,235');
      expect(formatQuantityInput(0)).toBe('0');
    });

    it('returns empty string for non-finite values', () => {
      expect(formatQuantityInput(Number.NaN)).toBe('');
      expect(formatQuantityInput(Number.POSITIVE_INFINITY)).toBe('');
      expect(formatQuantityInput(Number.NEGATIVE_INFINITY)).toBe('');
    });
  });

  describe('unit helpers', () => {
    it('identifies fractional units', () => {
      expect(isFractionalUnit('KG')).toBe(true);
      expect(isFractionalUnit('G')).toBe(true);
      expect(isFractionalUnit('ML')).toBe(true);
      expect(isFractionalUnit('L')).toBe(true);
      expect(isFractionalUnit('UN')).toBe(false);
    });

    it('returns +/- step per unit', () => {
      expect(quantityStep('UN')).toBe(1);
      expect(quantityStep('KG')).toBe(0.1);
      expect(quantityStep('L')).toBe(0.1);
      expect(quantityStep('G')).toBe(1);
      expect(quantityStep('ML')).toBe(1);
    });
  });
});
