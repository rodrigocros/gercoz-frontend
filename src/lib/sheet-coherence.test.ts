import { yieldPcCoherence } from './sheet-coherence';

describe('yieldPcCoherence', () => {
  it('bloqueia quando o rendimento excede o total de PC dos contribuintes', () => {
    const result = yieldPcCoherence({
      yieldMode: 'FORMULATION',
      yieldWeight: 3.6,
      contributingPcTotal: 3,
      yieldUnit: 'KG',
    });

    expect(result.status).toBe('blocked');
    expect(result.message).toContain('excede o total de PC');
    expect(result.message).toContain('3,6 KG');
    expect(result.message).toContain('3 KG');
  });

  it('avisa quando o rendimento fica abaixo do total de PC', () => {
    const result = yieldPcCoherence({
      yieldMode: 'FORMULATION',
      yieldWeight: 2.5,
      contributingPcTotal: 3,
      yieldUnit: 'KG',
    });

    expect(result.status).toBe('warning');
    expect(result.message).toContain('menor que o total de PC');
  });

  it('não alerta quando o rendimento é igual ao total de PC', () => {
    expect(
      yieldPcCoherence({
        yieldMode: 'FORMULATION',
        yieldWeight: 3,
        contributingPcTotal: 3,
        yieldUnit: 'KG',
      }),
    ).toEqual({ status: 'ok', message: null });
  });

  it('não bloqueia nos casos sem base de comparação', () => {
    expect(
      yieldPcCoherence({
        yieldMode: 'COMPONENT',
        yieldWeight: 5,
        contributingPcTotal: 3,
        yieldUnit: 'KG',
      }).status,
    ).toBe('ok');
    expect(
      yieldPcCoherence({
        yieldMode: 'FORMULATION',
        yieldWeight: 5,
        contributingPcTotal: null,
        yieldUnit: 'KG',
      }).status,
    ).toBe('ok');
    expect(
      yieldPcCoherence({
        yieldMode: 'FORMULATION',
        yieldWeight: null,
        contributingPcTotal: 3,
        yieldUnit: 'KG',
      }).status,
    ).toBe('ok');
  });
});
