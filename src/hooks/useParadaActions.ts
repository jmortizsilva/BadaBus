import { useCallback, useMemo } from 'react';
import { AccessibilityActionEvent, AccessibilityActionInfo } from 'react-native';
import { useTubasa } from '../state/TubasaContext';
import { Parada } from '../types';
import { announceTiempoLinea, parseLineasPaso, prettyLinea } from '../utils/lineas';

/**
 * Acciones de rotor de VoiceOver unificadas para una fila de parada (favoritas,
 * cercanas y paradas de una línea). Convención:
 *  - Doble toque (acción por defecto) → abre la pantalla de la parada (via onPress).
 *  - Una acción por cada línea que pasa → consulta y anuncia su tiempo en vivo.
 *  - Una acción para añadir/quitar de favoritos.
 */
export function useParadaActions(parada: Parada, onOpen: () => void) {
  const { isFavorite, addFavorite, removeFavorite } = useTubasa();
  const fav = isFavorite(parada.stopCode);
  const lineas = useMemo(() => parseLineasPaso(parada.lineasPaso), [parada.lineasPaso]);

  const accessibilityActions = useMemo<AccessibilityActionInfo[]>(
    () => [
      { name: 'abrir', label: 'Abrir parada' },
      ...lineas.map((core) => ({ name: `lin:${core}`, label: `Tiempo de ${prettyLinea(core)}` })),
      { name: 'fav', label: fav ? 'Quitar de favoritos' : 'Añadir a favoritos' },
    ],
    [lineas, fav]
  );

  const onAccessibilityAction = useCallback(
    (event: AccessibilityActionEvent) => {
      const action = event.nativeEvent.actionName;
      if (action === 'abrir' || action === 'activate') {
        onOpen();
        return;
      }
      if (action === 'fav') {
        if (fav) {
          void removeFavorite(parada.stopCode);
        } else {
          void addFavorite(parada);
        }
        return;
      }
      if (action.startsWith('lin:')) {
        void announceTiempoLinea(parada, action.slice(4));
      }
    },
    [parada, fav, onOpen, addFavorite, removeFavorite]
  );

  return { accessibilityActions, onAccessibilityAction, fav, lineas };
}
