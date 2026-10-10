import { Parada } from '../types';
import { haversineMeters } from './distance';

/**
 * Lógica pura del aviso de parada de bajada: dónde está el autobús dentro del recorrido,
 * qué aviso toca y cuándo dejar de seguir. Sin módulos nativos ni reloj propio, para
 * probarla con Jest; la fontanería (ubicación, almacenamiento, notificaciones) va en
 * services/seguimientoViaje.ts.
 *
 * Viene de AccessBus. La parada se localiza con el vecino más cercano dentro de una
 * ventana hacia delante (el autobús nunca retrocede), sin proyectar sobre el tramo entre
 * paradas: con paradas urbanas cada 250-400 m basta, y una proyección podría dar un
 * resultado "detrás" por el ruido del GPS.
 */

export interface PuntoGPS {
  lat: number;
  lon: number;
}

export interface EstadoSeguimiento {
  indice: number;
  distanciaM: number;
}

/** Paradas que se miran por delante del último índice conocido. */
const VENTANA_DEFECTO = 15;

/**
 * A más distancia que esto de cualquier parada, la lectura no hace avanzar el recorrido.
 * En AccessBus no había tope: una lectura lejos de la ruta (un GPS que tarda en fijarse
 * al arrancar) podía saltar varias paradas y dar el aviso de golpe.
 */
export const DISTANCIA_MAXIMA_M = 150;

/** Sin avanzar de parada en este tiempo, se deja de seguir (atasco, o el GPS se perdió). */
export const LIMITE_INACTIVIDAD_MS = 25 * 60 * 1000;
/** Tope absoluto, por si algo deja el viaje activo indefinidamente. */
export const LIMITE_DURACION_MS = 3 * 60 * 60 * 1000;

/**
 * Parada más cercana al punto sin retroceder del índice mínimo. `undefined` si ninguna
 * parada de la ventana tiene coordenadas o la secuencia ya se agotó.
 */
export function localizarParadaMasCercana(
  punto: PuntoGPS,
  secuencia: Parada[],
  indiceMinimo: number,
  ventana: number = VENTANA_DEFECTO,
): EstadoSeguimiento | undefined {
  const fin = Math.min(secuencia.length, indiceMinimo + ventana);
  let mejor: EstadoSeguimiento | undefined;
  for (let i = Math.max(0, indiceMinimo); i < fin; i++) {
    const parada = secuencia[i];
    if (parada.lat === undefined || parada.lon === undefined) {
      continue;
    }
    const distanciaM = haversineMeters(punto.lat, punto.lon, parada.lat, parada.lon);
    if (!mejor || distanciaM < mejor.distanciaM) {
      mejor = { indice: i, distanciaM };
    }
  }
  return mejor;
}

export type NivelAviso = 'dos_paradas' | 'una_parada' | 'llegando' | 'pasada';

/** Nivel de aviso según las paradas que quedan; `undefined` si faltan más de dos. */
export function calcularNivelAviso(
  indiceActual: number,
  indiceDestino: number,
): NivelAviso | undefined {
  const restantes = indiceDestino - indiceActual;
  if (restantes < 0) {
    return 'pasada';
  }
  if (restantes === 0) {
    return 'llegando';
  }
  if (restantes === 1) {
    return 'una_parada';
  }
  if (restantes === 2) {
    return 'dos_paradas';
  }
  return undefined;
}

export type ErrorViaje = 'parada_no_encontrada' | 'bajada_antes_de_subida' | 'sin_subida';

/**
 * Índices de subida y bajada dentro del recorrido de un sentido. La subida es la parada
 * desde la que se llegó al recorrido si la hay; si no, la más cercana a la ubicación.
 */
export function prepararViaje(
  secuencia: Parada[],
  bajada: string,
  subida: { codigo?: string; punto?: PuntoGPS },
): { ok: true; indiceOrigen: number; indiceDestino: number } | { ok: false; error: ErrorViaje } {
  const indiceDestino = secuencia.findIndex((p) => p.stopCode === bajada);
  if (indiceDestino === -1) {
    return { ok: false, error: 'parada_no_encontrada' };
  }
  let indiceOrigen = -1;
  if (subida.codigo) {
    indiceOrigen = secuencia.findIndex((p) => p.stopCode === subida.codigo);
  } else if (subida.punto) {
    // Solo hasta la bajada: la subida tiene que ir antes que ella.
    indiceOrigen =
      localizarParadaMasCercana(subida.punto, secuencia.slice(0, indiceDestino), 0, Infinity)
        ?.indice ?? -1;
  }
  if (indiceOrigen === -1) {
    return { ok: false, error: subida.codigo ? 'parada_no_encontrada' : 'sin_subida' };
  }
  if (indiceOrigen >= indiceDestino) {
    return { ok: false, error: 'bajada_antes_de_subida' };
  }
  return { ok: true, indiceOrigen, indiceDestino };
}

export interface EstadoPaso {
  indiceActual: number;
  indiceDestino: number;
  nivelAvisado: NivelAviso | null;
  iniciadoEn: number;
  ultimaActividadEn: number;
}

export type DecisionPaso =
  | {
      tipo: 'seguir';
      indiceActual: number;
      ultimaActividadEn: number;
      nivelAvisado: NivelAviso | null;
      avisar?: NivelAviso;
    }
  | { tipo: 'llegado'; avisar: 'llegando' | 'pasada' }
  | { tipo: 'detenido'; motivo: 'inactividad' | 'duracion' };

/** Qué hacer con una ubicación nueva. `ahora` va inyectado para probar los límites. */
export function decidirPaso(
  estado: EstadoPaso,
  secuencia: Parada[],
  punto: PuntoGPS,
  ahora: number,
): DecisionPaso {
  const localizado = localizarParadaMasCercana(punto, secuencia, estado.indiceActual);
  const avanzo = Boolean(
    localizado &&
    localizado.indice > estado.indiceActual &&
    localizado.distanciaM <= DISTANCIA_MAXIMA_M,
  );
  const indiceActual = avanzo ? localizado!.indice : estado.indiceActual;
  const ultimaActividadEn = avanzo ? ahora : estado.ultimaActividadEn;

  const nivel = calcularNivelAviso(indiceActual, estado.indiceDestino);
  if (nivel === 'llegando' || nivel === 'pasada') {
    return { tipo: 'llegado', avisar: nivel };
  }
  if (ahora - estado.iniciadoEn > LIMITE_DURACION_MS) {
    return { tipo: 'detenido', motivo: 'duracion' };
  }
  if (ahora - ultimaActividadEn > LIMITE_INACTIVIDAD_MS) {
    return { tipo: 'detenido', motivo: 'inactividad' };
  }
  const nuevo = nivel && nivel !== estado.nivelAvisado ? nivel : undefined;
  return {
    tipo: 'seguir',
    indiceActual,
    ultimaActividadEn,
    nivelAvisado: nivel ?? estado.nivelAvisado,
    avisar: nuevo,
  };
}

/** Título y cuerpo de cada notificación. Se leen en voz alta: son contrato. */
export function textoAviso(
  aviso: NivelAviso | 'inactividad' | 'duracion',
  destino: string,
): { titulo: string; cuerpo: string } {
  switch (aviso) {
    case 'dos_paradas':
      return { titulo: 'Quedan 2 paradas', cuerpo: `Bajas en ${destino}.` };
    case 'una_parada':
      return { titulo: 'Queda 1 parada', cuerpo: `Bajas en ${destino}.` };
    case 'llegando':
      return { titulo: 'Llegando a tu parada', cuerpo: `${destino}.` };
    case 'pasada':
      return { titulo: 'Te has pasado tu parada', cuerpo: `${destino}.` };
    case 'inactividad':
      return {
        titulo: 'Aviso detenido',
        cuerpo: `Llevabas ${LIMITE_INACTIVIDAD_MS / 60_000} minutos sin avanzar.`,
      };
    case 'duracion':
      return {
        titulo: 'Aviso detenido',
        cuerpo: `El aviso llevaba ${LIMITE_DURACION_MS / 3_600_000} horas activado.`,
      };
  }
}
