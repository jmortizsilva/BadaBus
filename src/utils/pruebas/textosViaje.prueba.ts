import { textoErrorViaje, textoViaje } from '../textosViaje';

describe('textos del viaje', () => {
  const viaje = {
    lin: '5',
    destinoNombre: 'Plaza de España',
    indiceActual: 3,
    indiceDestino: 7,
    estado: 'activo' as const,
  };

  it('dice la línea, dónde bajas y cuántas paradas quedan', () => {
    expect(textoViaje(viaje)).toBe('Línea 5, bajas en Plaza de España, quedan 4 paradas');
  });

  it('concuerda el singular', () => {
    expect(textoViaje({ ...viaje, indiceActual: 6 })).toBe(
      'Línea 5, bajas en Plaza de España, queda 1 parada',
    );
  });

  it('cuenta cómo terminó', () => {
    expect(textoViaje({ ...viaje, estado: 'llegado' })).toBe('Has llegado a Plaza de España');
    expect(textoViaje({ ...viaje, estado: 'pasado' })).toBe(
      'Te has pasado tu parada, Plaza de España',
    );
    expect(textoViaje({ ...viaje, estado: 'duracion' })).toBe(
      'Aviso detenido: llevaba 3 horas activado',
    );
  });

  it('explica qué falta cuando no se puede activar', () => {
    expect(textoErrorViaje('sin_ubicacion_siempre')).toBe(
      'Hace falta la ubicación "Siempre" para avisarte con la pantalla bloqueada.',
    );
  });
});
