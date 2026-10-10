import type { ErrorIniciar, EstadoViaje } from '../services/seguimientoViaje';
import { LIMITE_DURACION_MS } from './seguimientoParada';

/** Textos del aviso de bajada en pantalla. Se leen en voz alta: son contrato. */

export function textoErrorViaje(error: ErrorIniciar): string {
  switch (error) {
    case 'bajada_antes_de_subida':
      return 'Esa parada está antes que la tuya en este sentido.';
    case 'parada_no_encontrada':
      return 'Esa parada no está en este sentido de la línea.';
    case 'sin_subida':
      return 'No se ha podido saber en qué parada subes. Abre la línea desde tu parada.';
    case 'sin_notificaciones':
      return 'Hace falta permitir las notificaciones para avisarte.';
    case 'sin_ubicacion':
      return 'Hace falta permitir la ubicación para avisarte.';
    case 'sin_ubicacion_siempre':
      return 'Hace falta la ubicación "Siempre" para avisarte con la pantalla bloqueada.';
  }
}

function paradas(n: number): string {
  return n === 1 ? 'queda 1 parada' : `quedan ${n} paradas`;
}

/** Lo que dice el aviso del viaje en Inicio, según cómo va o cómo terminó. */
export function textoViaje(viaje: {
  lin: string;
  destinoNombre: string;
  indiceActual: number;
  indiceDestino: number;
  estado: EstadoViaje;
}): string {
  switch (viaje.estado) {
    case 'activo':
      return `Línea ${viaje.lin}, bajas en ${viaje.destinoNombre}, ${paradas(
        Math.max(0, viaje.indiceDestino - viaje.indiceActual),
      )}`;
    case 'llegado':
      return `Has llegado a ${viaje.destinoNombre}`;
    case 'pasado':
      return `Te has pasado tu parada, ${viaje.destinoNombre}`;
    case 'inactividad':
      return 'Aviso detenido: llevabas mucho tiempo sin avanzar';
    case 'duracion':
      return `Aviso detenido: llevaba ${LIMITE_DURACION_MS / 3_600_000} horas activado`;
  }
}
