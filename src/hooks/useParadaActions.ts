import { useCallback, useMemo } from 'react';
import { AccessibilityActionEvent, AccessibilityActionInfo } from 'react-native';
import { useTubasa } from '../state/TubasaContext';
import { Parada } from '../types';
import { announceTiempoLinea, parseLineasPaso, prettyLinea } from '../utils/lineas';

/**
 * Acciones de rotor de VoiceOver unificadas para una fila de parada (favoritas,
 * cercanas y paradas de una línea). Convención:
 *  - "Activar" (acción por defecto de VoiceOver) → abre la parada (via onPress).
 *  - Una acción por cada línea → consulta y anuncia su tiempo en vivo.
 *  - Una acción para añadir/quitar de favoritos.
 *  - En el recorrido de una línea, una para avisar al bajar en esa parada.
 *
 * Importante: en iOS, VoiceOver anuncia el `name` de la acción, no el `label`.
 * Por eso el texto legible se pone en el propio `name` y despachamos por ese texto.
 */
export function useParadaActions(parada: Parada, onOpen: () => void, onAvisarBajada?: () => void) {
  const { isFavorite, addFavorite, removeFavorite } = useTubasa();
  const fav = isFavorite(parada.stopCode);
  const lineas = useMemo(() => parseLineasPaso(parada.lineasPaso), [parada.lineasPaso]);

  const { accessibilityActions, handlers } = useMemo(() => {
    const actions: AccessibilityActionInfo[] = [];
    const map = new Map<string, () => void>();

    lineas.forEach((core) => {
      const name = prettyLinea(core);
      actions.push({ name, label: name });
      map.set(name, () => void announceTiempoLinea(parada, core));
    });

    const favName = fav ? 'Quitar de favoritos' : 'Añadir a favoritos';
    actions.push({ name: favName, label: favName });
    map.set(favName, () => {
      if (fav) {
        void removeFavorite(parada.stopCode);
      } else {
        void addFavorite(parada);
      }
    });

    if (onAvisarBajada) {
      const avisarName = 'Avisarme al bajar aquí';
      actions.push({ name: avisarName, label: avisarName });
      map.set(avisarName, onAvisarBajada);
    }

    return { accessibilityActions: actions, handlers: map };
  }, [lineas, fav, parada, addFavorite, removeFavorite, onAvisarBajada]);

  const onAccessibilityAction = useCallback(
    (event: AccessibilityActionEvent) => {
      const name = event.nativeEvent.actionName;
      if (name === 'activate') {
        onOpen();
        return;
      }
      handlers.get(name)?.();
    },
    [handlers, onOpen],
  );

  return { accessibilityActions, onAccessibilityAction, fav, lineas };
}
