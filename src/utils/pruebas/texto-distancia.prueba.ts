import { formatDistance, haversineMeters } from '../distance';
import { firstInt, normalizeText, toNumber } from '../text';

describe('texto', () => {
  it('normaliza tildes y mayúsculas para buscar', () => {
    expect(normalizeText('  Avenida de Elvás ')).toBe('avenida de elvas');
  });

  it('lee números con coma decimal', () => {
    expect(toNumber('38,87')).toBe(38.87);
    expect(toNumber('abc')).toBeUndefined();
  });

  it('saca el primer entero de un texto', () => {
    expect(firstInt('9 Minutos.')).toBe(9);
    expect(firstInt('2710m')).toBe(2710);
    expect(firstInt('sin número')).toBeUndefined();
  });
});

describe('distancia', () => {
  it('un grado de latitud son unos 111 km', () => {
    expect(haversineMeters(38, -7, 39, -7)).toBeCloseTo(111195, -2);
  });

  it('formatea metros y kilómetros a la española', () => {
    expect(formatDistance(349.6)).toBe('350 m');
    expect(formatDistance(1234)).toBe('1,2 km');
  });
});
