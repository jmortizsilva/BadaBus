import { Tiempo } from '../types';

/** Texto para VoiceOver de un tiempo de paso concreto. */
export function spokenTiempo(t: Tiempo): string {
  const cuando =
    t.minutos !== undefined
      ? t.minutos <= 0
        ? 'llegando'
        : `en ${t.minutos} ${t.minutos === 1 ? 'minuto' : 'minutos'}`
      : t.tiempoText;
  return `${t.linea}, ${cuando}${t.distanciaText ? `, a ${t.distanciaText}` : ''}`;
}

/** Resumen hablado de todos los tiempos de una parada. */
export function summarizeTiempos(times: Tiempo[]): string {
  if (times.length === 0) {
    return 'Sin próximos pasos ahora mismo';
  }
  return times.map(spokenTiempo).join('. ');
}

/** Texto visual compacto para la fila (p.ej. "L5 9 min · L7 22 min"). */
export function compactTiempos(times: Tiempo[], max = 3): string {
  if (times.length === 0) {
    return 'Sin datos';
  }
  return times
    .slice(0, max)
    .map((t) => `${t.linea.replace(/^L[IÍ]NEA\s*/i, 'L')} ${t.minutos ?? '·'} min`)
    .join(' · ');
}
