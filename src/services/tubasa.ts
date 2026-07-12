import { Linea, Parada, Tiempo } from '../types';
import { firstInt, toNumber } from '../utils/text';

// API interna del portal de tiempos de llegada de TUBASA (Badajoz).
// JSON, sin autenticación. Va por HTTP: en iOS requiere la excepción ATS declarada
// en app.json (NSExceptionDomains -> tubasa.autobus.cloud).
const API_BASE = 'http://tubasa.autobus.cloud/tiemposdellegada/api/';
const NETWORK_TIMEOUT_MS = 20_000;

async function fetchWithTimeout(url: string, timeoutMs = NETWORK_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') {
      throw new Error(`Tiempo de espera agotado (${timeoutMs}ms)`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetchWithTimeout(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

/** Lista de líneas, ordenada por el campo `orden` de la API. */
export async function getLineas(): Promise<Linea[]> {
  const payload = await fetchJson<{ ok: boolean; data?: any[] }>(`${API_BASE}?action=lineas`);
  return (payload.data ?? [])
    .map(
      (raw): Linea => ({
        id: String(raw?.id ?? ''),
        lin: String(raw?.lin ?? '').trim(),
        nombre: String(raw?.nombre ?? '').trim(),
        descripcion: String(raw?.descripcion ?? '').trim(),
        colorFondo: String(raw?.color_fondo ?? '888888'),
        colorTexto: String(raw?.color_texto ?? 'FFFFFF'),
        orden: toNumber(raw?.orden) ?? 999,
      })
    )
    .filter((l) => l.id)
    .sort((a, b) => a.orden - b.orden);
}

// El endpoint `correspondencias` guarda por tipo de día (LV/SAB/DOM) el sentido
// (1 ida / 2 vuelta), el orden dentro del sentido y los transbordos de cada parada.
// A veces SAB/DOM vienen vacíos: usamos el primer día con datos (normalmente LV),
// que define la estructura del recorrido con independencia del día.
function pickDay<T extends Record<string, any>>(byDay: any, preferred?: string): T {
  if (!byDay) {
    return {} as T;
  }
  // Prefiere el tipo de día activo que reporta el servidor (festivos incluidos);
  // si ese día no trae datos, cae a LV/SAB/DOM en ese orden.
  const order = [preferred, 'LV', 'SAB', 'DOM'].filter(Boolean) as string[];
  for (const d of order) {
    const value = byDay[d];
    if (value && !Array.isArray(value) && Object.keys(value).length > 0) {
      return value as T;
    }
  }
  return {} as T;
}

export interface DiaServicio {
  /** LV (laborable), SAB (sábado) o DOM (domingo/festivo). */
  tipoDia: string;
  /** Etiqueta legible del operador, p.ej. "Horario Domingo". */
  etiqueta: string;
}

/**
 * Tipo de día de servicio activo según el operador (tiene en cuenta festivos).
 * Se obtiene del endpoint `correspondencias` de una línea cualquiera.
 */
export async function getDiaServicio(lineaId: string): Promise<DiaServicio | undefined> {
  try {
    const corr = await fetchJson<any>(
      `${API_BASE}?action=correspondencias&linea=${encodeURIComponent(lineaId)}`
    );
    const tipoDia = String(corr?.current_tipo_dia ?? '').trim();
    const etiqueta = String(corr?.etiqueta_dia ?? '').trim();
    if (!tipoDia && !etiqueta) {
      return undefined;
    }
    return { tipoDia, etiqueta };
  } catch {
    return undefined;
  }
}

/**
 * Paradas de una línea, combinando la metadata (nombre, coordenadas) del endpoint
 * `paradas` con el sentido/orden/transbordos del endpoint `correspondencias`.
 */
export async function getParadasLinea(lineaId: string): Promise<Parada[]> {
  const [paradasRes, corr] = await Promise.all([
    fetchJson<{ data?: any[] }>(`${API_BASE}?action=paradas&linea=${encodeURIComponent(lineaId)}`),
    fetchJson<any>(`${API_BASE}?action=correspondencias&linea=${encodeURIComponent(lineaId)}`).catch(
      () => null
    ),
  ]);

  const meta = new Map<string, any>();
  (paradasRes.data ?? []).forEach((p) => meta.set(String(p?.stop_code), p));

  const preferido = String(corr?.current_tipo_dia ?? '').trim();
  const sentidos = pickDay<Record<string, string>>(corr?.sentidos, preferido);
  const ordenes = pickDay<Record<string, number | string>>(corr?.ordenes, preferido);
  const enlaces = pickDay<Record<string, string>>(corr?.data, preferido);

  const codes = new Set<string>([...meta.keys(), ...Object.keys(sentidos)]);
  const result: Parada[] = [];

  codes.forEach((code) => {
    const m = meta.get(code);
    const sentido = Number(sentidos[code]) === 2 ? 2 : 1;
    result.push({
      stopCode: code,
      stopName: m ? String(m.stop_name ?? '').trim() : `Parada ${code}`,
      lat: m ? toNumber(m.lat) : undefined,
      lon: m ? toNumber(m.lon) : undefined,
      lineasPaso: m ? String(m.lineas_paso ?? '').trim() || undefined : undefined,
      secuencia: m ? toNumber(m.secuencia) : undefined,
      sentido,
      ordenSentido: toNumber(ordenes[code]) ?? toNumber(m?.secuencia) ?? 0,
      enlaces: (enlaces[code] || '').trim() || undefined,
    });
  });

  result.sort(
    (a, b) => (a.sentido ?? 1) - (b.sentido ?? 1) || (a.ordenSentido ?? 0) - (b.ordenSentido ?? 0)
  );
  return result;
}

/** Tiempos de paso en tiempo real de una parada, ordenados por minutos. */
export async function getTiempos(stopCode: string): Promise<Tiempo[]> {
  const payload = await fetchJson<{ data?: any[] }>(
    `${API_BASE}?action=tiempos&parada=${encodeURIComponent(stopCode)}`
  );
  return (payload.data ?? [])
    .map((raw): Tiempo => {
      const tiempoText = String(raw?.tiempo ?? '').trim();
      const distanciaText = String(raw?.distancia ?? '').trim();
      return {
        linea: String(raw?.linea ?? '').trim(),
        tiempoText,
        minutos: firstInt(tiempoText),
        distanciaText,
        distanciaM: firstInt(distanciaText),
      };
    })
    .sort((a, b) => (a.minutos ?? Number.MAX_SAFE_INTEGER) - (b.minutos ?? Number.MAX_SAFE_INTEGER));
}

/**
 * Índice global de paradas (única por código) recorriendo todas las líneas.
 * Sirve para buscar paradas por nombre, calcular las más cercanas y resolver el
 * nombre/coordenadas de un favorito guardado sólo por su código. Es pesado
 * (~1 petición por línea), por eso se cachea con TTL largo en el contexto.
 */
export async function getAllStops(lineas: Linea[]): Promise<Parada[]> {
  const map = new Map<string, Parada>();
  for (const linea of lineas) {
    try {
      const res = await fetchJson<{ data?: any[] }>(
        `${API_BASE}?action=paradas&linea=${encodeURIComponent(linea.id)}`
      );
      (res.data ?? []).forEach((p) => {
        const code = String(p?.stop_code);
        if (!code || map.has(code)) {
          return;
        }
        map.set(code, {
          stopCode: code,
          stopName: String(p?.stop_name ?? '').trim() || `Parada ${code}`,
          lat: toNumber(p?.lat),
          lon: toNumber(p?.lon),
          lineasPaso: String(p?.lineas_paso ?? '').trim() || undefined,
        });
      });
    } catch {
      // si una línea falla, seguimos con el resto
    }
  }
  return [...map.values()];
}
