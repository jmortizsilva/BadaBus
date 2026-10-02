import { lineaCore, parseLineasPaso } from '../lineas';

describe('lineaCore', () => {
  it('iguala las dos formas en que llega una línea', () => {
    expect(lineaCore('L5')).toBe('5');
    expect(lineaCore('LÍNEA 5')).toBe('5');
    expect(lineaCore('LC1')).toBe('C1');
    expect(lineaCore('LÍNEA C1')).toBe('C1');
  });

  it('respeta los sufijos de las nocturnas y festivas', () => {
    expect(lineaCore('L18N')).toBe('18N');
    expect(lineaCore('LÍNEA 18F')).toBe('18F');
  });

  it('no toca las especiales que no empiezan por L', () => {
    expect(lineaCore('S1')).toBe('S1');
  });
});

describe('parseLineasPaso', () => {
  it('quita duplicados que solo difieren en el formato', () => {
    expect(parseLineasPaso('L5, LÍNEA 5,LC1')).toEqual(['5', 'C1']);
  });

  it('ignora huecos y respeta el tope', () => {
    expect(parseLineasPaso('L1,,L2, ,L3', 2)).toEqual(['1', '2']);
  });

  it('sin dato devuelve lista vacía', () => {
    expect(parseLineasPaso(undefined)).toEqual([]);
  });
});
