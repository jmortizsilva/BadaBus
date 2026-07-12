import { useCallback, useEffect, useState } from 'react';
import { TimesState } from '../components/ParadaRow';
import { getTiempos } from '../services/tubasa';
import { Tiempo } from '../types';

export interface StopTimes {
  state: TimesState;
  times: Tiempo[];
}

/**
 * Carga (y permite recargar) los tiempos de paso de un conjunto de paradas en
 * paralelo. Se usa en Inicio para que las filas de favoritos y paradas cercanas
 * lleguen ya con los tiempos, y así el rotor de VoiceOver pueda recorrerlos.
 */
export function useStopTimes(stopCodes: string[]) {
  const [map, setMap] = useState<Record<string, StopTimes>>({});
  const codesKey = stopCodes.join(',');

  const load = useCallback(async () => {
    if (stopCodes.length === 0) {
      setMap({});
      return;
    }
    setMap((prev) => {
      const next: Record<string, StopTimes> = { ...prev };
      stopCodes.forEach((code) => {
        next[code] = { state: 'loading', times: prev[code]?.times ?? [] };
      });
      return next;
    });
    await Promise.all(
      stopCodes.map(async (code) => {
        try {
          const times = await getTiempos(code);
          setMap((prev) => ({ ...prev, [code]: { state: 'ready', times } }));
        } catch {
          setMap((prev) => ({
            ...prev,
            [code]: { state: 'error', times: prev[code]?.times ?? [] },
          }));
        }
      })
    );
    // codesKey resume la lista de códigos; recargamos si cambia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codesKey]);

  useEffect(() => {
    void load();
  }, [load]);

  return { map, reload: load };
}
