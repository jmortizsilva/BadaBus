import { AccessibilityInfo } from 'react-native';
import { getTiempos } from '../services/tubasa';
import { Parada } from '../types';
import { spokenTiempo } from './tiempos';

/**
 * Núcleo de una etiqueta de línea, para comparar "L5" ~ "LÍNEA 5", "LC1" ~ "LÍNEA C1".
 * "L5"->"5", "LC1"->"C1", "LM2"->"M2", "L18N"->"18N", "LÍNEA 18F"->"18F", "S1"->"S1".
 */
export function lineaCore(label: string): string {
  let s = label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .trim();
  s = s.replace(/^LINEA\s*/, '');
  // En las etiquetas de TUBASA la "L" inicial es el prefijo de "Línea" (L5, LC1,
  // LM2, L18N, LCA...). Las líneas especiales "S1"/"S2" no llevan L, así que quitar
  // una única L inicial (cuando queda algo detrás) es seguro.
  if (s.startsWith('L') && s.length > 1) {
    s = s.slice(1);
  }
  return s.trim();
}

/** Nombre legible de una línea a partir de su núcleo (p.ej. "5" -> "Línea 5"). */
export function prettyLinea(core: string): string {
  return `Línea ${core}`;
}

/** Lista de líneas que pasan por una parada, deduplicadas por núcleo y limitadas. */
export function parseLineasPaso(lineasPaso: string | undefined, max = 12): string[] {
  if (!lineasPaso) {
    return [];
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of lineasPaso.split(',')) {
    const label = raw.trim();
    if (!label) {
      continue;
    }
    const core = lineaCore(label);
    if (seen.has(core)) {
      continue;
    }
    seen.add(core);
    result.push(core);
    if (result.length >= max) {
      break;
    }
  }
  return result;
}

/**
 * Consulta la API en el momento y anuncia por VoiceOver el tiempo de paso de una
 * línea concreta en una parada. Es lo que dispara cada acción de rotor por línea.
 */
export async function announceTiempoLinea(parada: Parada, core: string): Promise<void> {
  const nombre = prettyLinea(core);
  AccessibilityInfo.announceForAccessibility(`Consultando ${nombre} en ${parada.stopName}`);
  try {
    const times = await getTiempos(parada.stopCode);
    const match = times.filter((t) => lineaCore(t.linea) === core);
    if (match.length === 0) {
      AccessibilityInfo.announceForAccessibility(`${nombre}: sin paso próximo ahora mismo`);
      return;
    }
    AccessibilityInfo.announceForAccessibility(match.map(spokenTiempo).join('. '));
  } catch {
    AccessibilityInfo.announceForAccessibility(`No se pudo consultar ${nombre}`);
  }
}
