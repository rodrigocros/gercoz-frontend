import { render, screen, fireEvent } from '@testing-library/react';
import { SubrecipeSelect } from './subrecipe-select';
import { useTechnicalSheets, useTechnicalSheetRevisions } from '@/hooks/use-technical-sheets';

jest.mock('@/hooks/use-technical-sheets');

beforeEach(() => {
  jest.clearAllMocks();
  (useTechnicalSheets as jest.Mock).mockReturnValue({
    data: [{ id: 's1', code: 'PROT-001', name: 'Peito de frango desfiado', isActive: true, latestRevision: null }],
  });
  (useTechnicalSheetRevisions as jest.Mock).mockReturnValue({
    data: [
      { id: 'r2', revisionNumber: 2, status: 'DRAFT', supersededAt: null },
      { id: 'r1', revisionNumber: 1, status: 'APPROVED', supersededAt: null },
    ],
  });
});

describe('SubrecipeSelect', () => {
  it('lista só revisões aprovadas e devolve o id escolhido', () => {
    const onChange = jest.fn();
    render(<SubrecipeSelect value={null} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('Ficha da subreceita'));
    fireEvent.click(screen.getByText('PROT-001 — Peito de frango desfiado'));
    fireEvent.click(screen.getByLabelText('Revisão da subreceita'));
    expect(screen.queryByText('v2')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('v1'));
    expect(onChange).toHaveBeenCalledWith('r1');
  });

  it('avisa quando a ficha não tem revisão aprovada', () => {
    (useTechnicalSheetRevisions as jest.Mock).mockReturnValue({
      data: [{ id: 'r3', revisionNumber: 3, status: 'DRAFT', supersededAt: null }],
    });
    render(<SubrecipeSelect value={null} onChange={jest.fn()} />);
    fireEvent.click(screen.getByLabelText('Ficha da subreceita'));
    fireEvent.click(screen.getByText('PROT-001 — Peito de frango desfiado'));
    expect(screen.queryByLabelText('Revisão da subreceita')).not.toBeInTheDocument();
    expect(screen.getByText('Nenhuma revisão aprovada')).toBeInTheDocument();
  });

  it('mostra sufixo "substituída" na revisão aprovada antiga', () => {
    (useTechnicalSheetRevisions as jest.Mock).mockReturnValue({
      data: [
        { id: 'r1', revisionNumber: 1, status: 'APPROVED', supersededAt: '2026-01-01T00:00:00.000Z' },
      ],
    });
    render(<SubrecipeSelect value={null} onChange={jest.fn()} />);
    fireEvent.click(screen.getByLabelText('Ficha da subreceita'));
    fireEvent.click(screen.getByText('PROT-001 — Peito de frango desfiado'));
    fireEvent.click(screen.getByLabelText('Revisão da subreceita'));
    expect(screen.getByText('v1 (substituída)')).toBeInTheDocument();
  });

  it('hidrata a ficha a partir de initialSheetId sem interação', () => {
    render(
      <SubrecipeSelect
        value="r1"
        initialSheetId="s1"
        onChange={jest.fn()}
      />,
    );
    expect(screen.getByLabelText('Revisão da subreceita')).toBeInTheDocument();
    expect(
      screen.getByText('PROT-001 — Peito de frango desfiado'),
    ).toBeInTheDocument();
  });
});
