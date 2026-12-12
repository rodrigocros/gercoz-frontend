import {
  allowedActions, buildCreateInput, buildPlanningInput, formatAttainment,
  formatDeviation, productionStatusLabel, productionStatusVariant,
  suggestedLotCode, validateNewLot,
} from './production';

describe('rótulos e variantes', () => {
  it('traduz os status', () => {
    expect(productionStatusLabel('PLANNED')).toBe('Planejado');
    expect(productionStatusLabel('IN_PROGRESS')).toBe('Em andamento');
    expect(productionStatusLabel('CLOSED')).toBe('Fechado');
    expect(productionStatusLabel('CANCELLED')).toBe('Cancelado');
  });

  it('mapeia variantes de badge', () => {
    expect(productionStatusVariant('PLANNED')).toBe('secondary');
    expect(productionStatusVariant('IN_PROGRESS')).toBe('default');
    expect(productionStatusVariant('CLOSED')).toBe('outline');
    expect(productionStatusVariant('CANCELLED')).toBe('destructive');
  });
});

describe('allowedActions', () => {
  it('oferece ciclo completo em PLANNED para ADMIN', () => {
    expect(allowedActions('PLANNED', 'ADMIN')).toEqual([
      'edit-plan', 'start', 'cancel', 'export',
    ]);
  });

  it('não oferece corrigir nesta fase', () => {
    expect(allowedActions('CLOSED', 'ADMIN')).toEqual(['export']);
  });

  it('mantém COOK somente leitura', () => {
    expect(allowedActions('PLANNED', 'COOK')).toEqual(['export']);
    expect(allowedActions('IN_PROGRESS', 'CASHIER')).toEqual(['export']);
  });
});

describe('suggestedLotCode', () => {
  it('gera LOTE-AAAAMMDD-HHMM no horário local', () => {
    expect(suggestedLotCode(new Date(2026, 11, 12, 14, 5))).toBe(
      'LOTE-20261212-1405',
    );
  });
});

describe('validateNewLot', () => {
  const base = {
    code: 'LOTE-1', sheetRevisionId: 'rev-1', targetMode: 'portions' as const,
    portions: '24', weight: '', notes: '', team: '', shift: '',
  };

  it('exige código, revisão e meta válida', () => {
    expect(
      validateNewLot({
        ...base, code: '  ', sheetRevisionId: '', portions: '0',
      }),
    ).toEqual({
      code: 'Informe o código do lote',
      sheetRevisionId: 'Escolha a revisão aprovada',
      portions: 'Informe as porções (inteiro maior que zero)',
    });
  });

  it('valida o peso quando a meta é por peso', () => {
    expect(
      validateNewLot({ ...base, targetMode: 'weight', weight: '0' }),
    ).toEqual({ weight: 'Informe o peso (maior que zero)' });
  });
});

describe('buildCreateInput', () => {
  const values = {
    code: '  LOTE-1 ', sheetRevisionId: 'rev-1', portions: '24', weight: '3,6',
    notes: '  ', team: 'Equipe A', shift: '',
  };

  it('envia só porções no modo porções', () => {
    expect(buildCreateInput({ ...values, targetMode: 'portions' })).toEqual({
      code: 'LOTE-1', sheetRevisionId: 'rev-1', plannedPortions: 24,
      team: 'Equipe A',
    });
  });

  it('envia só peso no modo por peso', () => {
    expect(buildCreateInput({ ...values, targetMode: 'weight' })).toEqual({
      code: 'LOTE-1', sheetRevisionId: 'rev-1', plannedWeight: 3.6,
      team: 'Equipe A',
    });
  });
});

describe('buildPlanningInput', () => {
  const detail = {
    id: 'o1', code: 'LOTE-1', status: 'PLANNED' as const, version: 3,
    plannedWeight: 3.6, plannedPortions: 24, packagingCost: null,
    otherCosts: null, equipment: null, program: null, gn: null,
    batches: null, shift: null, team: null, startAt: null, notes: null,
  };

  it('inclui a versão e omite campos vazios', () => {
    expect(
      buildPlanningInput(detail, {
        plannedPortions: '30', plannedWeight: '', packagingCost: '1,5',
        otherCosts: '', equipment: '', program: '', gn: '', batches: '',
        shift: 'Noite', team: '', startAt: '', notes: '',
      }),
    ).toEqual({
      version: 3, plannedPortions: 30, packagingCost: 1.5, shift: 'Noite',
    });
  });
});

describe('formatação do resumo', () => {
  it('mostra aderência em porcentagem pt-BR', () => {
    expect(formatAttainment(22 / 24)).toBe('91,7%');
    expect(formatAttainment(null)).toBe('—');
  });

  it('mostra desvio com sinal explícito', () => {
    expect(formatDeviation(-2)).toBe('-2');
    expect(formatDeviation(1)).toBe('+1');
    expect(formatDeviation(0)).toBe('0');
    expect(formatDeviation(null)).toBe('—');
  });
});
