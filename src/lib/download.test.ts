import { downloadBlob } from './download';

describe('downloadBlob', () => {
  it('cria um link temporário com o nome do arquivo e clica', () => {
    const anchor = { href: '', download: '', click: jest.fn(), remove: jest.fn() };
    const createElement = jest.spyOn(document, 'createElement').mockReturnValue(anchor as unknown as HTMLElement);
    const createObjectURL = jest.fn(() => 'blob:mock');
    const revokeObjectURL = jest.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });

    downloadBlob(new Blob(['a;b']), 'PROT-001-r1.csv');

    expect(createElement).toHaveBeenCalledWith('a');
    expect(createObjectURL).toHaveBeenCalled();
    expect(anchor.download).toBe('PROT-001-r1.csv');
    expect(anchor.href).toBe('blob:mock');
    expect(anchor.click).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');
  });
});
