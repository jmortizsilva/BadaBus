import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Parada } from '../types';
import {
  decidirPaso,
  ErrorViaje,
  NivelAviso,
  prepararViaje,
  PuntoGPS,
  textoAviso,
} from '../utils/seguimientoParada';
import { asegurarPermisoNotificaciones, avisar } from './notificaciones';

/**
 * Fontanería del aviso de parada de bajada: permisos, seguimiento de la ubicación en
 * segundo plano y el viaje activo. Lo que se decide está en utils/seguimientoParada.ts.
 *
 * El viaje vive en AsyncStorage porque la tarea en segundo plano (tareaSeguimiento.ts)
 * corre fuera de React: iOS puede arrancar la app sin interfaz solo para entregarle una
 * ubicación, y entonces no hay estado de ningún componente que leer.
 */

export const TAREA_SEGUIMIENTO = 'badabus-seguimiento-parada';

const STORAGE_VIAJE = 'tubasa.viaje.v1';

export type EstadoViaje = 'activo' | 'llegado' | 'pasado' | 'inactividad' | 'duracion';

export interface ViajeActivo {
  lin: string;
  sentido: 1 | 2;
  destinoNombre: string;
  /** Recorrido del sentido, en orden, con coordenadas. */
  secuencia: Parada[];
  indiceOrigen: number;
  indiceDestino: number;
  indiceActual: number;
  nivelAvisado: NivelAviso | null;
  iniciadoEn: number;
  ultimaActividadEn: number;
  estado: EstadoViaje;
}

export type ErrorIniciar =
  ErrorViaje | 'sin_notificaciones' | 'sin_ubicacion' | 'sin_ubicacion_siempre';

export async function leerViajeActivo(): Promise<ViajeActivo | null> {
  const raw = await AsyncStorage.getItem(STORAGE_VIAJE);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as ViajeActivo;
  } catch {
    return null;
  }
}

async function guardarViaje(viaje: ViajeActivo): Promise<void> {
  await AsyncStorage.setItem(STORAGE_VIAJE, JSON.stringify(viaje));
}

async function pararSeguimiento(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(TAREA_SEGUIMIENTO)) {
    await Location.stopLocationUpdatesAsync(TAREA_SEGUIMIENTO);
  }
}

/**
 * Pide los permisos en orden (notificaciones, ubicación al usarla, ubicación siempre) y
 * arranca el seguimiento. `subida.codigo` es la parada desde la que se llegó al
 * recorrido; sin ella se toma la más cercana a `subida.punto`.
 */
export async function iniciarViaje(params: {
  lin: string;
  sentido: 1 | 2;
  secuencia: Parada[];
  bajada: Parada;
  subida: { codigo?: string; punto?: PuntoGPS };
  ahora?: () => number;
}): Promise<{ ok: true } | { ok: false; error: ErrorIniciar }> {
  const ahora = params.ahora ?? Date.now;
  // Con la parada de subida ya conocida, se valida antes de pedir ningún permiso.
  if (params.subida.codigo) {
    const previo = prepararViaje(params.secuencia, params.bajada.stopCode, params.subida);
    if (!previo.ok) {
      return previo;
    }
  }

  if (!(await asegurarPermisoNotificaciones())) {
    return { ok: false, error: 'sin_notificaciones' };
  }
  let enUso = await Location.getForegroundPermissionsAsync();
  if (enUso.status !== 'granted') {
    enUso = await Location.requestForegroundPermissionsAsync();
    if (enUso.status !== 'granted') {
      return { ok: false, error: 'sin_ubicacion' };
    }
  }
  let siempre = await Location.getBackgroundPermissionsAsync();
  if (siempre.status !== 'granted') {
    siempre = await Location.requestBackgroundPermissionsAsync();
    if (siempre.status !== 'granted') {
      return { ok: false, error: 'sin_ubicacion_siempre' };
    }
  }

  let subida = params.subida;
  if (!subida.codigo && !subida.punto) {
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      subida = { punto: { lat: pos.coords.latitude, lon: pos.coords.longitude } };
    } catch {
      // Sin posición, prepararViaje devuelve 'sin_subida'.
    }
  }
  const preparado = prepararViaje(params.secuencia, params.bajada.stopCode, subida);
  if (!preparado.ok) {
    return preparado;
  }

  const inicio = ahora();
  await guardarViaje({
    lin: params.lin,
    sentido: params.sentido,
    destinoNombre: params.bajada.stopName,
    secuencia: params.secuencia,
    indiceOrigen: preparado.indiceOrigen,
    indiceDestino: preparado.indiceDestino,
    indiceActual: preparado.indiceOrigen,
    nivelAvisado: null,
    iniciadoEn: inicio,
    ultimaActividadEn: inicio,
    estado: 'activo',
  });

  await pararSeguimiento();
  await Location.startLocationUpdatesAsync(TAREA_SEGUIMIENTO, {
    accuracy: Location.Accuracy.High,
    distanceInterval: 30,
    activityType: Location.ActivityType.OtherNavigation,
    showsBackgroundLocationIndicator: true,
    pausesUpdatesAutomatically: false,
  });
  return { ok: true };
}

/** Cancelación de la persona: para el seguimiento y borra el viaje. */
export async function cancelarViaje(): Promise<void> {
  await pararSeguimiento();
  await AsyncStorage.removeItem(STORAGE_VIAJE);
}

/** Para el seguimiento pero conserva el viaje, para que Inicio cuente cómo terminó. */
async function terminarViaje(viaje: ViajeActivo, estado: EstadoViaje): Promise<void> {
  await guardarViaje({ ...viaje, estado });
  await pararSeguimiento();
}

/** Lo llama la tarea en segundo plano con cada ubicación nueva. */
export async function procesarUbicacion(punto: PuntoGPS, ahora: number): Promise<void> {
  const viaje = await leerViajeActivo();
  if (!viaje || viaje.estado !== 'activo') {
    // Un viaje ya terminado no debería seguir recibiendo ubicaciones.
    await pararSeguimiento();
    return;
  }

  const decision = decidirPaso(viaje, viaje.secuencia, punto, ahora);
  switch (decision.tipo) {
    case 'llegado': {
      const { titulo, cuerpo } = textoAviso(decision.avisar, viaje.destinoNombre);
      await avisar(titulo, cuerpo);
      await terminarViaje(viaje, decision.avisar === 'llegando' ? 'llegado' : 'pasado');
      return;
    }
    case 'detenido': {
      const { titulo, cuerpo } = textoAviso(decision.motivo, viaje.destinoNombre);
      await avisar(titulo, cuerpo);
      await terminarViaje(viaje, decision.motivo);
      return;
    }
    case 'seguir': {
      if (decision.avisar) {
        const { titulo, cuerpo } = textoAviso(decision.avisar, viaje.destinoNombre);
        await avisar(titulo, cuerpo);
      }
      await guardarViaje({
        ...viaje,
        indiceActual: decision.indiceActual,
        ultimaActividadEn: decision.ultimaActividadEn,
        nivelAvisado: decision.nivelAvisado,
      });
    }
  }
}
