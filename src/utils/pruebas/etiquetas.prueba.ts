import { etiquetaParadaRecorrido } from '../etiquetas';

describe('etiqueta de una parada del recorrido', () => {
  const parada = { stopName: 'Plaza de España', stopCode: '122' };

  it('lleva el número de parada, que antes solo se veía', () => {
    expect(etiquetaParadaRecorrido(parada, { tuParada: false, favorita: false })).toBe(
      'Plaza de España. Parada 122.',
    );
  });

  it('dice primero si es tu parada y al final enlaces y favoritos', () => {
    expect(
      etiquetaParadaRecorrido({ ...parada, enlaces: 'L5, L7' }, { tuParada: true, favorita: true }),
    ).toBe('Tu parada. Plaza de España. Parada 122. Enlaces: L5, L7. En favoritos.');
  });
});
