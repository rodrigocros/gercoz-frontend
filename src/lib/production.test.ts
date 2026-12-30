import {
  allowedActions, buildAllocationPreviewInput, buildCloseInput,
  buildCloseLotInput,
  buildConsumptionInput,
  buildConsumptionUpdateInput, buildControlInput, buildCorrectInput,
  buildCorrectWithOutputsInput, buildCreateInput, buildOutputsPayload,
  buildPlanningInput, calculatedLeftover, convertQuantity,
  formatAttainment, formatDeviation,
  initialCloseLotValues, initialOutputValuesForOrder,
  isOutOfLimits, leftoverPolicyLabel, outputLossReasons,
  outputSnapshotSignature,
  planningMetaConsistent, planningMetaInput,
  productionStatusLabel, productionStatusVariant, suggestedLotCode,
  validateClose, validateConsumption, validateControl,
  validateCorrect, validateCorrectWithOutputs,
  validateNewLot, validateOutputValues, validatePlanning,
} from './production';
import type { ProductionLossDetail, ProductionOrderDetail, ProductionOutputDetail } from '@/types/production';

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
        targetMode: 'portions', plannedPortions: '30', plannedWeight: '',
        packagingCost: '1,5', otherCosts: '', equipment: '', program: '',
        gn: '', batches: '', shift: 'Noite', team: '', startAt: '', notes: '',
      }),
    ).toEqual({
      version: 3, plannedPortions: 30, packagingCost: 1.5, shift: 'Noite',
    });
  });

  it('omite custos não editados para o backend reescalar', () => {
    expect(
      buildPlanningInput(
        detail,
        {
          targetMode: 'portions', plannedPortions: '30', plannedWeight: '',
          packagingCost: '1,5', otherCosts: '2', equipment: '', program: '',
          gn: '', batches: '', shift: '', team: '', startAt: '', notes: '',
        },
        { includeCosts: false },
      ),
    ).toEqual({ version: 3, plannedPortions: 30 });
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

describe('allowedActions (operação)', () => {
  it('oferece fechar em IN_PROGRESS', () => {
    expect(allowedActions('IN_PROGRESS', 'ADMIN')).toEqual([
      'close', 'cancel', 'export',
    ]);
    expect(allowedActions('IN_PROGRESS', 'CHEF')).toEqual([
      'close', 'cancel', 'export',
    ]);
  });

  it('oferece corrigir em CLOSED somente para ADMIN', () => {
    expect(allowedActions('CLOSED', 'ADMIN')).toEqual(['export', 'correct']);
    expect(allowedActions('CLOSED', 'CHEF')).toEqual(['export']);
  });

  it('mantém cancelado apenas com exportação', () => {
    expect(allowedActions('CANCELLED', 'ADMIN')).toEqual(['export']);
  });
});

describe('leftoverPolicyLabel', () => {
  it('traduz a política de sobra', () => {
    expect(leftoverPolicyLabel('ALL_TO_PORTIONS')).toBe('Tudo em porções');
    expect(leftoverPolicyLabel('LEFTOVER_SEPARATE')).toBe('Sobra separada');
    expect(leftoverPolicyLabel('DISCOUNT_FROM_COST')).toBe('Sobra separada');
  });
});

describe('isOutOfLimits', () => {
  it('compara só o limite presente e aceita o valor no limite', () => {
    expect(isOutOfLimits({ value: 9, limitMin: 2, limitMax: 8 })).toBe(true);
    expect(isOutOfLimits({ value: 1, limitMin: 2, limitMax: 8 })).toBe(true);
    expect(isOutOfLimits({ value: 2, limitMin: 2, limitMax: 8 })).toBe(false);
    expect(isOutOfLimits({ value: 8, limitMin: 2, limitMax: 8 })).toBe(false);
    expect(isOutOfLimits({ value: 5, limitMin: 2, limitMax: null })).toBe(false);
    expect(isOutOfLimits({ value: -8, limitMin: null, limitMax: -10 })).toBe(true);
    expect(isOutOfLimits({ value: -12, limitMin: -10, limitMax: null })).toBe(true);
    expect(isOutOfLimits({ value: -12, limitMin: null, limitMax: -10 })).toBe(false);
  });
});

describe('consumo', () => {
  const values = {
    ingredientId: 'ing-1', quantity: '1,5', unit: 'KG' as const,
    sourceLot: '', notes: '',
  };

  it('exige insumo e quantidade positiva', () => {
    expect(
      validateConsumption({ ...values, ingredientId: '', quantity: '0' }),
    ).toEqual({
      ingredientId: 'Escolha o insumo',
      quantity: 'Informe a quantidade (maior que zero)',
    });
  });

  it('converte vírgula e omite opcionais vazios', () => {
    expect(
      buildConsumptionInput({ ...values, sourceLot: ' L1 ', notes: ' ' }),
    ).toEqual({
      ingredientId: 'ing-1', quantity: 1.5, unit: 'KG', sourceLot: 'L1',
    });
  });

  it('envia os campos editáveis e limpa os apagados', () => {
    expect(
      buildConsumptionUpdateInput({
        ...values, quantity: '2', sourceLot: '', notes: '',
      }),
    ).toEqual({ quantity: 2, unit: 'KG', sourceLot: '', notes: '' });
  });
});

describe('controle', () => {
  const values = {
    type: 'TEMPERATURE' as const, measuredAt: '2026-12-14T10:30', value: '4',
    unit: '°C', limitMin: '2', limitMax: '8', popRef: '', operator: '',
    action: '', notes: '',
  };

  it('exige data, valor e unidade', () => {
    expect(
      validateControl({ ...values, measuredAt: '', value: '', unit: '' }),
    ).toEqual({
      measuredAt: 'Informe a data e hora',
      value: 'Informe o valor',
      unit: 'Informe a unidade',
    });
  });

  it('bloqueia mínimo maior que o máximo', () => {
    expect(validateControl({ ...values, limitMin: '9', limitMax: '8' })).toEqual({
      limitMax: 'Limite mínimo não pode exceder o máximo',
    });
  });

  it('converte data local em ISO e omite opcionais vazios', () => {
    expect(buildControlInput(values)).toEqual({
      type: 'TEMPERATURE',
      measuredAt: new Date('2026-12-14T10:30').toISOString(),
      value: 4, unit: '°C', limitMin: 2, limitMax: 8,
    });
  });

  it('inclui referência, operador, ação e observação preenchidos', () => {
    expect(
      buildControlInput({
        ...values, popRef: ' POP-1 ', operator: 'Ana',
        action: 'Resfriar', notes: ' ok ',
      }),
    ).toMatchObject({
      popRef: 'POP-1', operator: 'Ana', action: 'Resfriar', notes: 'ok',
    });
  });
});

describe('fechamento', () => {
  const values = {
    actualWeight: '3', actualPortions: '22', rejectedPortions: '1',
    leftoverDestination: 'Equipe',
    packagingCost: '1,5', otherCosts: '', notes: '',
  };

  it('exige peso ou porções reais', () => {
    expect(
      validateClose({ ...values, actualWeight: '', actualPortions: '' }).general,
    ).toBe('Informe peso e porções reais');
  });

  it('bloqueia rejeitadas acima das reais', () => {
    expect(
      validateClose({ ...values, rejectedPortions: '23' }).rejectedPortions,
    ).toBe('Porções rejeitadas não podem exceder as realizadas');
  });

  it('exige porções reais antes de registrar rejeitadas', () => {
    expect(
      validateClose({
        ...values, actualPortions: '', rejectedPortions: '1',
      }).rejectedPortions,
    ).toBe('Informe as porções reais para registrar rejeitadas');
  });

  it('recusa quantidades e custos negativos', () => {
    expect(
      validateClose({
        ...values, actualWeight: '-1', packagingCost: '-1',
      }),
    ).toEqual({
      actualWeight: 'Peso real deve ser maior que zero',
      packagingCost: 'Valor deve ser maior ou igual a zero',
    });
  });

  it('converte números e envia só campos preenchidos', () => {
    expect(buildCloseInput({ ...values, otherCosts: '', notes: ' ' })).toEqual({
      actualWeight: 3, actualPortions: 22, rejectedPortions: 1,
      leftoverDestination: 'Equipe', packagingCost: 1.5,
    });
  });

  it('só envia confirmação de divergência quando marcada', () => {
    expect(buildCloseInput(values)).not.toHaveProperty('confirmDivergence');
    expect(buildCloseInput(values, true)).toMatchObject({
      confirmDivergence: true,
    });
  });
});

describe('correção auditada', () => {
  const values = {
    actualWeight: '3', actualPortions: '22', rejectedPortions: '0',
    leftoverDestination: '', packagingCost: '',
    otherCosts: '', notes: '', equipment: '', program: '', gn: '',
    batches: '', shift: '', team: '',
  };

  it('reaproveita as regras do fechamento e valida bateladas', () => {
    expect(
      validateCorrect({
        ...values, actualWeight: '', actualPortions: '', batches: '0',
      }),
    ).toEqual({
      general: 'Informe peso e porções reais',
      batches: 'Bateladas devem ser um inteiro maior que zero',
    });
  });

  it('inclui a versão e os campos de produção preenchidos', () => {
    expect(
      buildCorrectInput({ version: 4 }, {
        ...values, actualWeight: '3,2', equipment: 'Forno 1', program: 'P1',
        gn: 'GN1', batches: '2', shift: 'Noite', team: 'Equipe A',
      }),
    ).toMatchObject({
      version: 4, actualWeight: 3.2, equipment: 'Forno 1', program: 'P1',
      gn: 'GN1', batches: 2, shift: 'Noite', team: 'Equipe A',
    });
  });
});


describe('sobra calculada e conversão', () => {
  it('converte unidades de mesma dimensão e recusa dimensões diferentes', () => {
    expect(convertQuantity(150, 'G', 'KG')).toBeCloseTo(0.15, 10);
    expect(convertQuantity(2, 'L', 'ML')).toBe(2000);
    expect(() => convertQuantity(1, 'KG', 'L')).toThrow('Não é possível converter KG em L');
  });

  it('calcula a sobra como peso real menos porções × porção padrão', () => {
    expect(calculatedLeftover(3.6, 22, 150, 'G', 'KG')).toBeCloseTo(0.3, 10);
    expect(calculatedLeftover(3.3, 22, 150, 'G', 'KG')).toBeCloseTo(0, 10);
    expect(() => calculatedLeftover(3.0, 22, 150, 'G', 'KG')).toThrow(
      'Sobra não pode ser negativa',
    );
    expect(() => calculatedLeftover(3.0, 22, 0, 'G', 'KG')).toThrow(
      'Porção padrão da revisão deve ser maior que zero',
    );
  });
});

describe('planejamento da meta', () => {
  const base = {
    targetMode: 'portions' as const,
    plannedPortions: '30', plannedWeight: '', packagingCost: '', otherCosts: '',
    equipment: '', program: '', gn: '', batches: '', shift: '', team: '',
    startAt: '', notes: '',
  };

  it('valida só a meta escolhida e custos/bateladas preenchidos', () => {
    expect(validatePlanning({ ...base, plannedPortions: '0' })).toEqual({
      plannedPortions: 'Informe as porções (inteiro maior que zero)',
    });
    expect(
      validatePlanning({
        ...base, targetMode: 'weight', plannedWeight: '0',
        packagingCost: '-1', batches: '1,5',
      }),
    ).toEqual({
      plannedWeight: 'Informe o peso (maior que zero)',
      packagingCost: 'Valor deve ser maior ou igual a zero',
      batches: 'Bateladas devem ser um inteiro maior que zero',
    });
  });

  it('envia apenas o campo da meta escolhida', () => {
    expect(
      planningMetaInput({ ...base, targetMode: 'weight', plannedPortions: '30', plannedWeight: '4,5' }),
    ).toEqual({ plannedWeight: 4.5 });
    expect(planningMetaInput({ ...base, plannedPortions: '30' })).toEqual({
      plannedPortions: 30,
    });
  });

  it('confere o par peso/porções com a porção padrão', () => {
    expect(planningMetaConsistent(4.5, 30, 150, 'G', 'KG')).toBe(true);
    expect(planningMetaConsistent(5, 30, 150, 'G', 'KG')).toBe(false);
    expect(planningMetaConsistent(1, 1, 0, 'G', 'KG')).toBe(false);
  });
});

describe('fechamento e correção por saídas', () => {
  const outputFixture = (
    overrides: Partial<ProductionOutputDetail> = {},
  ): ProductionOutputDetail => ({
    id: 'out-1',
    sheetOutputId: 'so-1',
    itemId: 'item-1',
    itemName: 'Arroz cozido',
    itemUnit: 'KG',
    sortOrder: 0,
    isPrimary: true,
    isByproduct: false,
    unit: 'KG',
    plannedQuantity: 8,
    goodQuantity: 0,
    abnormalQuantity: 0,
    wasteQuantity: 0,
    specificUnitCost: 0,
    allocationValue: null,
    allocatedCost: null,
    abnormalLossCost: 0,
    wasteCost: 0,
    unitCost: null,
    stockLotId: null,
    ...overrides,
  });

  const orderFixture = (
    overrides: Partial<ProductionOrderDetail> = {},
  ): ProductionOrderDetail =>
    ({
      id: 'o1',
      outputs: [outputFixture()],
      losses: [],
      leftoverDestination: null,
      packagingCost: null,
      otherCosts: null,
      notes: null,
      ...overrides,
    }) as ProductionOrderDetail;

  it('mostra zero explícito nas quantidades e mantém observações vazias com motivos existentes separados', () => {
    const order = orderFixture({
      outputs: [
        outputFixture({
          goodQuantity: 7.5,
          abnormalQuantity: 0,
          wasteQuantity: 0,
        }),
        outputFixture({
          id: 'out-2',
          sheetOutputId: 'so-2',
          itemId: 'item-2',
          itemName: 'Caldo',
          goodQuantity: null,
          abnormalQuantity: 1,
          wasteQuantity: 0.5,
        }),
      ],
      losses: [
        {
          id: 'loss-1',
          productionOutputId: 'out-1',
          itemId: 'item-1',
          itemName: 'Arroz cozido',
          kind: 'ABNORMAL_LOSS',
          quantity: 0.5,
          unit: 'KG',
          costValue: 5,
          reason: 'Queimou no fundo',
          createdBy: 'u1',
          createdAt: '2026-12-10T08:00:00.000Z',
        },
        {
          id: 'loss-2',
          productionOutputId: 'out-1',
          itemId: 'item-1',
          itemName: 'Arroz cozido',
          kind: 'WASTE',
          quantity: 1,
          unit: 'KG',
          costValue: 4,
          reason: 'Sobrou',
          createdBy: 'u1',
          createdAt: '2026-12-10T08:00:00.000Z',
        },
      ],
    });

    const closeValues = initialCloseLotValues(order);
    expect(closeValues.outputs['so-1']).toEqual({
      goodQuantity: '7,5',
      abnormalLossQuantity: '0',
      wasteQuantity: '0',
      notes: '',
    });
    expect(closeValues.outputs['so-2'].goodQuantity).toBe('');
    expect(closeValues.outputs['so-2'].abnormalLossQuantity).toBe('1');
    expect(closeValues.outputs['so-2'].wasteQuantity).toBe('0,5');
    expect(initialOutputValuesForOrder(order)['so-1'].notes).toBe('');
    const firstOutput = order.outputs![0];
    expect(outputLossReasons(order, firstOutput)).toEqual({
      abnormal: ['Queimou no fundo'],
      waste: ['Sobrou'],
    });
    expect(outputLossReasons(order, order.outputs![1])).toEqual({
      abnormal: [],
      waste: [],
    });
  });

  it('omite observações no payload ao corrigir apenas custos para preservar os motivos existentes', () => {
    const order = orderFixture({
      packagingCost: 10,
      outputs: [
        outputFixture({
          goodQuantity: 7.5,
          abnormalQuantity: 0.5,
          wasteQuantity: 1,
        }),
      ],
      losses: [
        {
          id: 'loss-1',
          productionOutputId: 'out-1',
          itemId: 'item-1',
          itemName: 'Arroz cozido',
          kind: 'ABNORMAL_LOSS',
          quantity: 0.5,
          unit: 'KG',
          costValue: 5,
          reason: 'Queimou no fundo',
          createdBy: 'u1',
          createdAt: '2026-12-10T08:00:00.000Z',
        },
      ],
    });
    const outputValues = initialOutputValuesForOrder(order);
    const payload = buildCorrectWithOutputsInput(
      order,
      {
        actualWeight: '',
        actualPortions: '',
        rejectedPortions: '',
        leftoverDestination: '',
        packagingCost: '12',
        otherCosts: '',
        notes: '',
        equipment: '',
        program: '',
        gn: '',
        batches: '',
        shift: '',
        team: '',
      },
      outputValues,
    );
    expect(payload.packagingCost).toBe(12);
    expect(payload.outputs?.[0]).toEqual({
      sheetOutputId: 'so-1',
      goodQuantity: 7.5,
      abnormalLossQuantity: 0.5,
      wasteQuantity: 1,
    });
    expect(payload.outputs?.[0]).not.toHaveProperty('notes');
  });

  it('envia zero explícito ao limpar custos e envia porções rejeitadas ajustadas', () => {
    const order = orderFixture({
      packagingCost: 10,
      otherCosts: 5,
      outputs: [
        outputFixture({
          goodQuantity: 7.5,
          abnormalQuantity: 0.5,
          wasteQuantity: 1,
        }),
      ],
      losses: [
        {
          id: 'loss-1',
          productionOutputId: 'out-1',
          itemId: 'item-1',
          itemName: 'Arroz cozido',
          kind: 'ABNORMAL_LOSS',
          quantity: 0.5,
          unit: 'KG',
          costValue: 5,
          reason: 'Queimou no fundo',
          createdBy: 'u1',
          createdAt: '2026-12-10T08:00:00.000Z',
        },
      ],
    });
    const payload = buildCorrectWithOutputsInput(
      order,
      {
        actualWeight: '',
        actualPortions: '',
        rejectedPortions: '20',
        leftoverDestination: '',
        packagingCost: '',
        otherCosts: '',
        notes: '',
        equipment: '',
        program: '',
        gn: '',
        batches: '',
        shift: '',
        team: '',
      },
      initialOutputValuesForOrder(order),
    );
    expect(payload.packagingCost).toBe(0);
    expect(payload.otherCosts).toBe(0);
    expect(payload.rejectedPortions).toBe(20);
  });

  it('envia limpeza explícita de metadados e destinos ao esvaziar campos', () => {
    const order = orderFixture({
      packagingCost: 10,
      otherCosts: 5,
      rejectedPortions: 2,
      notes: 'Observação antiga',
      leftoverDestination: 'Descarte',
      equipment: 'Forno 1',
      program: 'P1',
      gn: 'GN1',
      batches: 2,
      shift: 'Noite',
      team: 'Equipe A',
      outputs: [
        outputFixture({
          goodQuantity: 7.5,
          abnormalQuantity: 0.5,
          wasteQuantity: 1,
        }),
      ],
    });
    const payload = buildCorrectWithOutputsInput(
      order,
      {
        actualWeight: '',
        actualPortions: '',
        rejectedPortions: '',
        leftoverDestination: '',
        packagingCost: '',
        otherCosts: '',
        notes: '',
        equipment: '',
        program: '',
        gn: '',
        batches: '',
        shift: '',
        team: '',
      },
      initialOutputValuesForOrder(order),
    );
    expect(payload).toMatchObject({
      packagingCost: 0,
      otherCosts: 0,
      rejectedPortions: 0,
      notes: '',
      leftoverDestination: '',
      equipment: '',
      program: '',
      gn: '',
      batches: null,
      shift: '',
      team: '',
    });
  });

  it('valida porções rejeitadas na correção por saída', () => {
    const outputs = [outputFixture({ goodQuantity: 7.5 })];
    const values = initialOutputValuesForOrder(orderFixture({ outputs }));
    const base = {
      actualWeight: '',
      actualPortions: '',
      rejectedPortions: '-1',
      leftoverDestination: '',
      packagingCost: '',
      otherCosts: '',
      notes: '',
      equipment: '',
      program: '',
      gn: '',
      batches: '',
      shift: '',
      team: '',
    };
    expect(
      validateCorrectWithOutputs(base, values, outputs).rejectedPortions,
    ).toBe('Porções rejeitadas devem ser um inteiro maior ou igual a zero');
    expect(
      validateCorrectWithOutputs(
        { ...base, rejectedPortions: '2' },
        values,
        outputs,
      ).rejectedPortions,
    ).toBeUndefined();
  });

  it('monta a prévia de rateio somente com quantidades válidas e sem notas', () => {
    const outputs = [
      outputFixture({ goodQuantity: null, abnormalQuantity: 0, wasteQuantity: 0 }),
    ];
    const empty = initialCloseLotValues(orderFixture({ outputs }));
    expect(buildAllocationPreviewInput(empty, outputs)).toBeNull();

    const values = {
      ...empty,
      packagingCost: '1,5',
      otherCosts: '2',
      outputs: {
        'so-1': {
          goodQuantity: '7,5',
          abnormalLossQuantity: '0,5',
          wasteQuantity: '1',
          notes: 'Queimou',
        },
      },
    };
    expect(buildAllocationPreviewInput(values, outputs)).toEqual({
      packagingCost: 1.5,
      otherCosts: 2,
      outputs: [
        {
          sheetOutputId: 'so-1',
          goodQuantity: 7.5,
          abnormalLossQuantity: 0.5,
          wasteQuantity: 1,
        },
      ],
    });
  });

  it('aplica a mesma limpeza explícita de campos na prévia e no fechamento', () => {
    const outputs = [outputFixture({ goodQuantity: null })];
    const order = orderFixture({
      packagingCost: 10,
      otherCosts: 5,
      leftoverDestination: 'Equipe',
      notes: 'Observação antiga',
      outputs,
    });
    const values = {
      ...initialCloseLotValues(order),
      leftoverDestination: '',
      packagingCost: '',
      otherCosts: '',
      notes: '',
      outputs: {
        'so-1': {
          goodQuantity: '7,5',
          abnormalLossQuantity: '',
          wasteQuantity: '',
          notes: '',
        },
      },
    };
    const expectedTopFields = {
      packagingCost: 0,
      otherCosts: 0,
      leftoverDestination: '',
      notes: '',
    };
    expect(buildAllocationPreviewInput(values, outputs, order)).toEqual({
      ...expectedTopFields,
      outputs: [{ sheetOutputId: 'so-1', goodQuantity: 7.5 }],
    });
    expect(buildCloseLotInput(values, outputs, false, order)).toMatchObject(
      expectedTopFields,
    );
  });

  it('detecta mudança em qualquer campo mutável do snapshot do lote', () => {
    const base = orderFixture();
    const baseSignature = outputSnapshotSignature(base);
    expect(outputSnapshotSignature(base)).toBe(baseSignature);
    expect(
      outputSnapshotSignature({
        ...base,
        outputs: [outputFixture({ plannedQuantity: 9 })],
      }),
    ).not.toBe(baseSignature);
    expect(outputSnapshotSignature({ ...base, id: 'o2' })).not.toBe(
      baseSignature,
    );
    const changes: Partial<ProductionOrderDetail>[] = [
      { packagingCost: 10 },
      { otherCosts: 5 },
      { rejectedPortions: 2 },
      { notes: 'Nova observação' },
      { equipment: 'Forno 2' },
      { program: 'P2' },
      { gn: 'GN2' },
      { batches: 3 },
      { shift: 'Manhã' },
      { team: 'Equipe B' },
      { leftoverDestination: 'Descarte' },
    ];
    for (const change of changes) {
      expect(outputSnapshotSignature({ ...base, ...change })).not.toBe(
        baseSignature,
      );
    }
  });

  it('envia limpeza explícita de campos de topo ao fechar após esvaziá-los', () => {
    const outputs = [outputFixture({ goodQuantity: null })];
    const order = orderFixture({
      packagingCost: 10,
      otherCosts: 5,
      leftoverDestination: 'Equipe',
      notes: 'Observação antiga',
      outputs,
    });
    const values = {
      ...initialCloseLotValues(order),
      leftoverDestination: '',
      packagingCost: '',
      otherCosts: '',
      notes: '',
      outputs: {
        'so-1': {
          goodQuantity: '7,5',
          abnormalLossQuantity: '0',
          wasteQuantity: '0',
          notes: '',
        },
      },
    };
    expect(buildCloseLotInput(values, outputs, false, order)).toEqual({
      packagingCost: 0,
      otherCosts: 0,
      leftoverDestination: '',
      notes: '',
      outputs: [{ sheetOutputId: 'so-1', goodQuantity: 7.5 }],
    });

    expect(
      buildCloseLotInput(
        { ...values, notes: '', leftoverDestination: '' },
        outputs,
        false,
        orderFixture({ outputs }),
      ),
    ).not.toHaveProperty('notes');
  });

  it('detecta mudança em motivos e valores das perdas no snapshot', () => {
    const loss = {
      id: 'loss-1',
      productionOutputId: 'out-1',
      itemId: 'item-1',
      itemName: 'Arroz cozido',
      kind: 'ABNORMAL_LOSS' as const,
      quantity: 0.5,
      unit: 'KG' as const,
      costValue: 5,
      reason: 'Queimou no fundo',
      createdBy: 'u1',
      createdAt: '2026-12-10T08:00:00.000Z',
    };
    const base = orderFixture({ losses: [loss] });
    const signature = outputSnapshotSignature(base);
    expect(outputSnapshotSignature(orderFixture({ losses: [{ ...loss }] }))).toBe(
      signature,
    );
    const changes: Partial<ProductionLossDetail>[] = [
      { reason: 'Sobrou' },
      { kind: 'WASTE' },
      { productionOutputId: 'out-2' },
      { itemId: 'item-2' },
      { quantity: 1 },
      { costValue: 4 },
    ];
    for (const change of changes) {
      expect(
        outputSnapshotSignature(
          orderFixture({ losses: [{ ...loss, ...change }] }),
        ),
      ).not.toBe(signature);
    }
  });

  it('codifica payload de fechamento por saídas com notas e zero válido', () => {
    const outputs = [outputFixture({ goodQuantity: 0 })];
    expect(
      buildOutputsPayload(outputs, {
        'so-1': {
          goodQuantity: '0',
          abnormalLossQuantity: '0',
          wasteQuantity: '0',
          notes: ' motivo ',
        },
      }),
    ).toEqual([
      { sheetOutputId: 'so-1', goodQuantity: 0, notes: 'motivo' },
    ]);
    expect(
      validateOutputValues(outputs, {
        'so-1': {
          goodQuantity: '0',
          abnormalLossQuantity: '0',
          wasteQuantity: '0',
          notes: '',
        },
      }).general,
    ).toBe(
      'Informe ao menos uma quantidade boa produzida; se houve perda total, cancele o lote e registre a perda.',
    );
  });
});
