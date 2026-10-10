import { Parada } from '../../types';
import {
  calcularNivelAviso,
  decidirPaso,
  EstadoPaso,
  LIMITE_DURACION_MS,
  LIMITE_INACTIVIDAD_MS,
  localizarParadaMasCercana,
  prepararViaje,
  textoAviso,
} from '../seguimientoParada';

// Paradas en línea recta, separadas unos 111 m (0,001º de latitud).
function secuencia(n: number): Parada[] {
  return Array.from({ length: n }, (_, i) => ({
    stopCode: String(i),
    stopName: `Parada ${i}`,
    lat: i * 0.001,
    lon: 0,
  }));
}

const enParada = (i: number) => ({ lat: i * 0.001, lon: 0 });
const MINUTO = 60_000;

describe('localizarParadaMasCercana', () => {
  it('encuentra la parada exacta cuando el punto coincide con ella', () => {
    const s = secuencia(5);
    const resultado = localizarParadaMasCercana(enParada(2), s, 0);
    expect(resultado?.indice).toBe(2);
    expect(resultado?.distanciaM).toBeLessThan(1);
  });

  it('no retrocede antes del índice mínimo, aunque una parada anterior esté más cerca', () => {
    const resultado = localizarParadaMasCercana(enParada(1), secuencia(5), 3);
    expect(resultado?.indice).toBeGreaterThanOrEqual(3);
  });

  it('no busca más allá de la ventana', () => {
    const resultado = localizarParadaMasCercana(enParada(18), secuencia(20), 0, 5);
    expect(resultado!.indice).toBeLessThan(5);
  });

  it('ignora las paradas sin coordenadas', () => {
    const s = secuencia(3);
    s[0] = { ...s[0], lat: undefined, lon: undefined };
    expect(localizarParadaMasCercana(enParada(0), s, 0)?.indice).not.toBe(0);
  });

  it('devuelve undefined si la secuencia ya se agotó', () => {
    expect(localizarParadaMasCercana(enParada(0), secuencia(3), 3)).toBeUndefined();
  });
});

describe('calcularNivelAviso', () => {
  it('no avisa si faltan más de dos paradas', () => {
    expect(calcularNivelAviso(0, 3)).toBeUndefined();
  });

  it('avisa con dos, con una, al llegar y al pasarse', () => {
    expect(calcularNivelAviso(3, 5)).toBe('dos_paradas');
    expect(calcularNivelAviso(4, 5)).toBe('una_parada');
    expect(calcularNivelAviso(5, 5)).toBe('llegando');
    expect(calcularNivelAviso(6, 5)).toBe('pasada');
  });
});

describe('prepararViaje', () => {
  const s = secuencia(10);

  it('usa la parada desde la que se llegó al recorrido como subida', () => {
    expect(prepararViaje(s, '7', { codigo: '2' })).toEqual({
      ok: true,
      indiceOrigen: 2,
      indiceDestino: 7,
    });
  });

  it('sin parada de origen, toma la más cercana a la ubicación', () => {
    expect(prepararViaje(s, '7', { punto: enParada(3) })).toMatchObject({ indiceOrigen: 3 });
  });

  it('con la ubicación pasada la bajada, sube en la anterior a la bajada y no después', () => {
    expect(prepararViaje(s, '4', { punto: enParada(8) })).toMatchObject({ indiceOrigen: 3 });
  });

  it('rechaza una bajada que va antes que la subida', () => {
    expect(prepararViaje(s, '2', { codigo: '5' })).toEqual({
      ok: false,
      error: 'bajada_antes_de_subida',
    });
  });

  it('distingue la falta de ubicación de una parada que no está en el recorrido', () => {
    expect(prepararViaje(s, '7', {})).toEqual({ ok: false, error: 'sin_subida' });
    expect(prepararViaje(s, '99', { codigo: '2' })).toEqual({
      ok: false,
      error: 'parada_no_encontrada',
    });
  });
});

describe('decidirPaso', () => {
  const s = secuencia(10);
  const inicio = 1_000_000;
  const estado = (cambios: Partial<EstadoPaso> = {}): EstadoPaso => ({
    indiceActual: 2,
    indiceDestino: 7,
    nivelAvisado: null,
    iniciadoEn: inicio,
    ultimaActividadEn: inicio,
    ...cambios,
  });

  it('avanza sin avisar mientras faltan más de dos paradas', () => {
    expect(decidirPaso(estado(), s, enParada(4), inicio + MINUTO)).toEqual({
      tipo: 'seguir',
      indiceActual: 4,
      ultimaActividadEn: inicio + MINUTO,
      nivelAvisado: null,
      avisar: undefined,
    });
  });

  it('avisa una sola vez de cada nivel', () => {
    const primera = decidirPaso(estado(), s, enParada(5), inicio + MINUTO);
    expect(primera).toMatchObject({ tipo: 'seguir', avisar: 'dos_paradas' });
    const repetida = decidirPaso(
      estado({ indiceActual: 5, nivelAvisado: 'dos_paradas' }),
      s,
      enParada(5),
      inicio + 2 * MINUTO,
    );
    expect(repetida).toMatchObject({ tipo: 'seguir', avisar: undefined });
  });

  it('termina al llegar a la parada de bajada', () => {
    expect(decidirPaso(estado({ indiceActual: 6 }), s, enParada(7), inicio)).toEqual({
      tipo: 'llegado',
      avisar: 'llegando',
    });
  });

  it('una lectura lejos de la ruta no hace avanzar', () => {
    const lejos = { lat: 0.006, lon: 0.01 }; // a más de un kilómetro de cualquier parada
    expect(decidirPaso(estado(), s, lejos, inicio + MINUTO)).toMatchObject({
      tipo: 'seguir',
      indiceActual: 2,
      ultimaActividadEn: inicio,
    });
  });

  it('se detiene tras demasiado tiempo sin avanzar', () => {
    const tarde = inicio + LIMITE_INACTIVIDAD_MS + 1;
    expect(decidirPaso(estado(), s, enParada(2), tarde)).toEqual({
      tipo: 'detenido',
      motivo: 'inactividad',
    });
  });

  it('avanzar justo a tiempo evita la parada por inactividad', () => {
    const tarde = inicio + LIMITE_INACTIVIDAD_MS + 1;
    expect(decidirPaso(estado(), s, enParada(3), tarde)).toMatchObject({ tipo: 'seguir' });
  });

  it('se detiene al pasar el tope de duración aunque siga avanzando', () => {
    const tarde = inicio + LIMITE_DURACION_MS + 1;
    expect(
      decidirPaso(estado({ ultimaActividadEn: tarde - MINUTO }), s, enParada(3), tarde),
    ).toEqual({ tipo: 'detenido', motivo: 'duracion' });
  });
});

describe('textoAviso', () => {
  it('dice cuántas paradas quedan y dónde bajas', () => {
    expect(textoAviso('dos_paradas', 'Plaza de España')).toEqual({
      titulo: 'Quedan 2 paradas',
      cuerpo: 'Bajas en Plaza de España.',
    });
    expect(textoAviso('una_parada', 'Plaza de España').titulo).toBe('Queda 1 parada');
    expect(textoAviso('llegando', 'Plaza de España')).toEqual({
      titulo: 'Llegando a tu parada',
      cuerpo: 'Plaza de España.',
    });
  });

  it('explica por qué se detuvo el aviso', () => {
    expect(textoAviso('inactividad', '').cuerpo).toBe('Llevabas 25 minutos sin avanzar.');
    expect(textoAviso('duracion', '').cuerpo).toBe('El aviso llevaba 3 horas activado.');
  });
});
