import { useState } from 'react';
import { AccessibilityActionEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme';
import { Parada, Tiempo } from '../types';
import { compactTiempos, spokenTiempo } from '../utils/tiempos';

export type TimesState = 'idle' | 'loading' | 'ready' | 'error';

export interface RotorAction {
  name: string;
  label: string;
  run: () => void;
}

interface Props {
  parada: Parada;
  onOpen: () => void;
  /** Tiempos precargados para poder recorrerlos con el rotor de VoiceOver. */
  times?: Tiempo[];
  timesState?: TimesState;
  distanceText?: string;
  extraActions?: RotorAction[];
  isLast?: boolean;
}

/**
 * Fila de parada. Cuando hay tiempos precargados, es un elemento "ajustable":
 * VoiceOver recorre cada tiempo de paso con flick vertical (arriba/abajo) sin
 * entrar en la parada, y ofrece acciones de rotor para abrir el detalle o
 * añadir/quitar de favoritos. Doble toque abre siempre el detalle completo.
 */
export default function ParadaRow({
  parada,
  onOpen,
  times = [],
  timesState = 'idle',
  distanceText,
  extraActions = [],
  isLast = false,
}: Props) {
  const [index, setIndex] = useState(-1);
  const hasTimes = timesState === 'ready' && times.length > 0;

  const baseLabel =
    `${parada.stopName}. Parada ${parada.stopCode}.` +
    (distanceText ? ` A ${distanceText}.` : '') +
    (parada.lineasPaso ? ` Líneas: ${parada.lineasPaso}.` : '');

  let valueText = '';
  if (timesState === 'loading') {
    valueText = 'Cargando tiempos';
  } else if (timesState === 'error') {
    valueText = 'No se pudieron cargar los tiempos, toca dos veces para reintentar';
  } else if (hasTimes) {
    const current = index >= 0 && index < times.length ? times[index] : undefined;
    valueText = current
      ? spokenTiempo(current)
      : `${times.length} ${times.length === 1 ? 'autobús próximo' : 'autobuses próximos'}. Desliza para oírlos`;
  } else if (timesState === 'ready') {
    valueText = 'Sin autobuses próximos ahora mismo';
  }

  const actions = [
    ...(hasTimes ? [{ name: 'increment' }, { name: 'decrement' }] : []),
    { name: 'activate' },
    { name: 'abrir', label: 'Abrir detalle de la parada' },
    ...extraActions.map((a) => ({ name: a.name, label: a.label })),
  ];

  const onAction = (event: AccessibilityActionEvent) => {
    const action = event.nativeEvent.actionName;
    if (action === 'activate' || action === 'abrir') {
      onOpen();
      return;
    }
    if (action === 'decrement') {
      setIndex((i) => Math.min(i + 1, times.length - 1));
      return;
    }
    if (action === 'increment') {
      setIndex((i) => Math.max(i - 1, 0));
      return;
    }
    const extra = extraActions.find((a) => a.name === action);
    extra?.run();
  };

  return (
    <Pressable
      style={[styles.row, !isLast && styles.divider]}
      onPress={onOpen}
      accessibilityRole={hasTimes ? 'adjustable' : 'button'}
      accessibilityLabel={baseLabel}
      accessibilityValue={hasTimes ? { text: valueText } : undefined}
      accessibilityHint={
        hasTimes
          ? 'Desliza arriba o abajo con un dedo para oír cada tiempo. Toca dos veces para el detalle.'
          : 'Toca dos veces para ver los tiempos de paso.'
      }
      accessibilityActions={actions}
      onAccessibilityAction={onAction}
    >
      <View style={styles.main}>
        <Text style={styles.name}>{parada.stopName}</Text>
        <Text style={styles.meta}>
          Parada {parada.stopCode}
          {distanceText ? ` · ${distanceText}` : ''}
        </Text>
        {parada.lineasPaso ? (
          <Text style={styles.lineas} numberOfLines={1}>
            {parada.lineasPaso}
          </Text>
        ) : null}
      </View>
      <View style={styles.times} importantForAccessibility="no-hide-descendants">
        {timesState === 'loading' ? (
          <Text style={styles.timesText}>…</Text>
        ) : (
          <Text style={styles.timesText}>{hasTimes ? compactTiempos(times) : ''}</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.border,
  },
  main: { flex: 1, gap: 2 },
  name: { color: theme.textStrong, fontSize: 17, fontWeight: '600' },
  meta: { color: theme.textMuted, fontSize: 13 },
  lineas: { color: theme.text, fontSize: 13, marginTop: 2 },
  times: { maxWidth: 120, alignItems: 'flex-end' },
  timesText: { color: theme.primary, fontSize: 13, fontWeight: '600', textAlign: 'right' },
});
