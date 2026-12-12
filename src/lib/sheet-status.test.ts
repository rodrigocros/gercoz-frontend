import { revisionStatusLabel } from './sheet-status';

describe('revisionStatusLabel', () => {
  it('traduz cada estado', () => {
    expect(revisionStatusLabel('DRAFT', null)).toBe('Rascunho');
    expect(revisionStatusLabel('IN_REVIEW', null)).toBe('Em revisão');
    expect(revisionStatusLabel('APPROVED', null)).toBe('Aprovada');
    expect(revisionStatusLabel('APPROVED', '2026-12-12T00:00:00.000Z')).toBe('Substituída');
    expect(revisionStatusLabel('ARCHIVED', null)).toBe('Arquivada');
  });
});
