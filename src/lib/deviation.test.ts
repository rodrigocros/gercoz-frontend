import {
  buildGenerateDeviationMovementInput,
  validateGenerateDeviationMovement,
  buildCloseInput, buildCreateDeviationInput, buildTransitionInput, buildVerifyInput,
  deviationPageActions, deviationStatusLabel, deviationStatusVariant, effectiveDueAt,
  isDeviationOverdue, severityLabel, validateClose,
  validateCreateDeviation, validateTransition, validateVerify,
} from './deviation';

const empty = {
  containment: '', cause: '', correctiveAction: '', disposition: '',
  newDueAt: '', notes: '',
};

it.each([
  ['OPEN', 'Aberto', 'default'],
  ['CONTAINED', 'Contido', 'secondary'],
  ['IN_TREATMENT', 'Em tratamento', 'secondary'],
  ['IN_VERIFICATION', 'Em verificação', 'outline'],
  ['CLOSED', 'Encerrado', 'outline'],
] as const)('status %s → %s/%s', (status, label, variant) => {
  expect(deviationStatusLabel(status)).toBe(label);
  expect(deviationStatusVariant(status)).toBe(variant);
});

it.each([
  ['LOW', 'Baixa'], ['MEDIUM', 'Média'], ['HIGH', 'Alta'], ['CRITICAL', 'Crítica'],
] as const)('gravidade %s → %s', (severity, label) => {
  expect(severityLabel(severity)).toBe(label);
});

it.each([
  ['OPEN', ['contain']],
  ['CONTAINED', ['treat']],
  ['IN_TREATMENT', ['treat', 'advance-verification']],
  ['IN_VERIFICATION', ['verify', 'close']],
  ['CLOSED', ['reopen']],
] as const)('ações em %s', (status, actions) => {
  expect(deviationPageActions(status)).toEqual(actions);
});

it('prazo efetivo usa newDueAt quando existe', () => {
  expect(effectiveDueAt({ dueAt: '2026-12-20T00:00:00Z', newDueAt: null }))
    .toBe('2026-12-20T00:00:00Z');
  expect(effectiveDueAt({ dueAt: '2026-12-20T00:00:00Z', newDueAt: '2026-12-30T00:00:00Z' }))
    .toBe('2026-12-30T00:00:00Z');
});

it('não marca atrasado depois de reabrir com prazo futuro', () => {
  const now = new Date('2026-12-25T12:00:00Z');
  expect(isDeviationOverdue(
    { status: 'IN_TREATMENT', dueAt: '2026-12-20T00:00:00Z', newDueAt: '2026-12-30T00:00:00Z' },
    now,
  )).toBe(false);
  expect(isDeviationOverdue(
    { status: 'IN_TREATMENT', dueAt: '2026-12-20T00:00:00Z', newDueAt: null },
    now,
  )).toBe(true);
  expect(isDeviationOverdue(
    { status: 'CLOSED', dueAt: '2026-12-20T00:00:00Z', newDueAt: null },
    now,
  )).toBe(false);
});

it('valida a abertura', () => {
  const errors = validateCreateDeviation({
    orderId: '', ingredientId: '', originStep: '', requirement: ' ', severity: '',
    impactedQuantity: '2,5', impactedUnit: '', description: '',
    responsible: '', dueAt: '',
  });
  expect(errors).toEqual({
    requirement: 'Informe o requisito',
    severity: 'Escolha a gravidade',
    impactedUnit: 'Informe a unidade da quantidade impactada',
    description: 'Informe a descrição',
    responsible: 'Informe o responsável',
    dueAt: 'Informe o prazo',
  });
});

it('monta o payload de abertura sem campos vazios e com ISO', () => {
  const input = buildCreateDeviationInput({
    orderId: 'order-1', ingredientId: '', originStep: ' ', requirement: ' Temperatura ',
    severity: 'HIGH', impactedQuantity: '2,5', impactedUnit: 'kg',
    description: ' Câmara quente ', responsible: ' Ana ',
    dueAt: '2026-12-20T18:00',
  });
  expect(input).toEqual({
    orderId: 'order-1', requirement: 'Temperatura', severity: 'HIGH',
    impactedQuantity: 2.5, impactedUnit: 'kg', description: 'Câmara quente',
    responsible: 'Ana', dueAt: expect.stringMatching(/^2026-12-20T/),
  });
  expect(input).not.toHaveProperty('originStep');
});

it('valida e monta cada transição', () => {
  expect(validateTransition('contain', { ...empty, containment: ' ' }))
    .toEqual({ containment: 'Informe a contenção' });
  expect(validateTransition('treat', { ...empty, cause: '', correctiveAction: '' }))
    .toEqual({ cause: 'Informe a causa', correctiveAction: 'Informe a ação corretiva' });
  expect(validateTransition('reopen', { ...empty, newDueAt: '', notes: '' }))
    .toEqual({ newDueAt: 'Informe um novo prazo', notes: 'Informe a justificativa da reabertura' });

  expect(buildTransitionInput('contain', 3, {
    ...empty, containment: ' Produto isolado ', notes: ' ',
  })).toEqual({ action: 'contain', version: 3, containment: 'Produto isolado' });
});

it('reopen com prazo futuro e justificativa não gera erro', () => {
  expect(validateTransition('reopen', {
    ...empty, newDueAt: '2099-01-01T10:00', notes: 'Reincidiu',
  })).toEqual({});
});

it('reopen com prazo no passado exige prazo futuro', () => {
  expect(validateTransition('reopen', {
    ...empty, newDueAt: '2020-01-01T10:00', notes: 'Reincidiu',
  })).toEqual({ newDueAt: 'Informe um novo prazo futuro' });
});

it('valida verificação e encerramento', () => {
  expect(validateVerify({
    verificationMethod: '', verificationResult: '', evidence: '',
    verificationPassed: '', notes: '',
  })).toEqual({
    verificationMethod: 'Informe o método de verificação',
    verificationResult: 'Informe o resultado da verificação',
    evidence: 'Informe a evidência',
    verificationPassed: 'Informe se a eficácia foi comprovada',
  });
  expect(validateClose({ disposition: ' ', notes: '' })).toEqual({});
  expect(buildCloseInput(4, { disposition: ' Descartado ', notes: '' }))
    .toEqual({ version: 4, disposition: 'Descartado' });
  expect(buildVerifyInput(3, {
    verificationMethod: ' Termômetro ', verificationResult: ' 4 °C ',
    evidence: ' FOTO-1 ', verificationPassed: 'true', notes: '',
  })).toEqual({
    version: 3, verificationMethod: 'Termômetro', verificationResult: '4 °C',
    evidence: 'FOTO-1', verificationPassed: true,
  });
});


it('valida e monta a movimentação de estoque do desvio', () => {
  expect(
    validateGenerateDeviationMovement({ type: 'LOSS', quantity: '', notes: '' }),
  ).toEqual({ quantity: 'Informe a quantidade' });
  expect(
    validateGenerateDeviationMovement({
      type: 'ADJUSTMENT',
      quantity: '0',
      notes: '',
    }),
  ).toEqual({ quantity: 'A quantidade deve ser maior que zero' });
  expect(
    buildGenerateDeviationMovementInput({
      type: 'LOSS',
      quantity: '2,5',
      notes: ' Descarte ',
    }),
  ).toEqual({ type: 'LOSS', quantity: 2.5, notes: 'Descarte' });
  expect(
    buildGenerateDeviationMovementInput({
      type: 'ADJUSTMENT',
      quantity: '3',
      notes: ' ',
    }),
  ).toEqual({ type: 'ADJUSTMENT', quantity: 3 });
});
