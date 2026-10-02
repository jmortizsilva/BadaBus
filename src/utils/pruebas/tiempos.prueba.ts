import { Tiempo } from '../../types';
import { compactTiempos, spokenTiempo, summarizeTiempos } from '../tiempos';

const tiempo = (parcial: Partial<Tiempo>): Tiempo => ({
  linea: 'LÍNEA 5',
  tiempoText: '',
  distanciaText: '',
  ...parcial,
});

describe('spokenTiempo', () => {
  it('dice "llegando" con cero minutos', () => {
    expect(spokenTiempo(tiempo({ minutos: 0 }))).toBe('LÍNEA 5, llegando');
  });

  it('concuerda minuto y minutos', () => {
    expect(spokenTiempo(tiempo({ minutos: 1 }))).toBe('LÍNEA 5, en 1 minuto');
    expect(spokenTiempo(tiempo({ minutos: 9, distanciaText: '2 km' }))).toBe(
      'LÍNEA 5, en 9 minutos, a 2 km',
    );
  });

  it('sin minutos usa el texto del servidor', () => {
    expect(spokenTiempo(tiempo({ tiempoText: 'Sin datos' }))).toBe('LÍNEA 5, Sin datos');
  });
});

describe('resúmenes', () => {
  it('avisa cuando no hay pasos', () => {
    expect(summarizeTiempos([])).toBe('Sin próximos pasos ahora mismo');
    expect(compactTiempos([])).toBe('Sin datos');
  });

  it('acorta "LÍNEA" a "L" en la fila', () => {
    expect(compactTiempos([tiempo({ minutos: 9 }), tiempo({ linea: 'LÍNEA 7' })])).toBe(
      'L5 9 min · L7 · min',
    );
  });
});
