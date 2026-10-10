import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useParadaActions } from '../hooks/useParadaActions';
import { LineasStackParamList } from '../navigation/types';
import { getParadasLinea } from '../services/tubasa';
import { theme } from '../theme';
import { Parada } from '../types';
import { etiquetaParadaRecorrido } from '../utils/etiquetas';

type Nav = NativeStackNavigationProp<LineasStackParamList, 'LineaParadas'>;

export default function LineaParadasScreen() {
  const route = useRoute<RouteProp<LineasStackParamList, 'LineaParadas'>>();
  const navigation = useNavigation<Nav>();
  // resaltarParada: código de la parada desde la que se llegó (si se vino de un
  // tiempo de llegada), para abrir su sentido y marcarla en el listado.
  const { linea, resaltarParada } = route.params;

  // La carga lleva el id de la línea a la que pertenece: así "cargando" se
  // deduce (la carga no es de esta línea) en vez de ponerlo a mano en el efecto.
  const [carga, setCarga] = useState<{ id: string; paradas: Parada[]; error: string }>();
  const loading = carga?.id !== linea.id;
  const paradas = useMemo(() => (loading ? [] : carga.paradas), [loading, carga]);
  const error = loading ? '' : carga.error;
  // undefined hasta que la persona cambia de sentido a mano.
  const [sentidoElegido, setSentidoElegido] = useState<1 | 2>();

  // Para desplazar automáticamente hasta la parada de origen: guardamos la
  // posición del contenedor de paradas y la de la fila resaltada, y hacemos
  // scroll una sola vez cuando conocemos ambas.
  const scrollRef = useRef<ScrollView>(null);
  const [cardY, setCardY] = useState<number | undefined>(undefined);
  const [filaY, setFilaY] = useState<number | undefined>(undefined);
  const scrollHecho = useRef(false);

  useEffect(() => {
    if (scrollHecho.current || !resaltarParada || cardY === undefined || filaY === undefined) {
      return;
    }
    scrollHecho.current = true;
    const y = Math.max(0, cardY + filaY - 12);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y, animated: true }));
  }, [cardY, filaY, resaltarParada]);

  // Encabezado único: la barra muestra "Línea X" y el cuerpo, el recorrido.
  useLayoutEffect(() => {
    navigation.setOptions({ title: `Línea ${linea.lin}` });
  }, [navigation, linea.lin]);

  useEffect(() => {
    let active = true;
    getParadasLinea(linea.id)
      .then((data) => active && setCarga({ id: linea.id, paradas: data, error: '' }))
      .catch(
        (err) =>
          active &&
          setCarga({ id: linea.id, paradas: [], error: String((err as Error).message ?? err) }),
      );
    return () => {
      active = false;
    };
  }, [linea.id]);

  // Al venir de una parada concreta, abre el sentido en que esa línea la sirve.
  const sentidoOrigen = resaltarParada
    ? paradas.find((p) => p.stopCode === resaltarParada)?.sentido
    : undefined;
  const sentido = sentidoElegido ?? sentidoOrigen ?? 1;

  const sentidosDisponibles = useMemo(() => {
    const set = new Set<1 | 2>();
    paradas.forEach((p) => set.add(p.sentido ?? 1));
    return [...set].sort();
  }, [paradas]);
  const hayDosSentidos = sentidosDisponibles.length > 1;

  const visibles = useMemo(
    () =>
      paradas
        .filter((p) => (hayDosSentidos ? (p.sentido ?? 1) === sentido : true))
        .sort((a, b) => (a.ordenSentido ?? 0) - (b.ordenSentido ?? 0)),
    [paradas, sentido, hayDosSentidos],
  );
  const destino = visibles.length > 0 ? visibles[visibles.length - 1].stopName : undefined;

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.screen}
      contentContainerStyle={styles.content}
      accessibilityLabel={`Paradas de la línea ${linea.lin}`}>
      <Text style={styles.header} accessibilityRole="header">
        {linea.descripcion}
      </Text>

      {hayDosSentidos && (
        <Pressable
          style={styles.sentidoButton}
          onPress={() => setSentidoElegido(sentido === 1 ? 2 : 1)}
          accessibilityRole="button"
          accessibilityLabel={`Cambiar sentido. Ahora: sentido ${sentido}${destino ? `, hacia ${destino}` : ''}`}
          accessibilityHint="Toca dos veces para ver el otro sentido">
          <Text style={styles.sentidoText}>
            🔁 Sentido {sentido}
            {destino ? ` · hacia ${destino}` : ''}
          </Text>
        </Pressable>
      )}

      {loading && <ActivityIndicator color={theme.primary} accessibilityLabel="Cargando paradas" />}
      {!loading && error ? <Text style={styles.note}>Error: {error}</Text> : null}
      {!loading && !error && visibles.length === 0 ? (
        <Text style={styles.note}>Esta línea no tiene paradas disponibles.</Text>
      ) : null}

      {visibles.length > 0 && (
        <View style={styles.card} onLayout={(e) => setCardY(e.nativeEvent.layout.y)}>
          {visibles.map((parada, i) => {
            const resaltar = parada.stopCode === resaltarParada;
            return (
              <LineaParadaRow
                key={`${parada.stopCode}-${i}`}
                parada={parada}
                order={i + 1}
                isLast={i === visibles.length - 1}
                resaltar={resaltar}
                onLayout={resaltar ? (y) => setFilaY(y) : undefined}
                onOpen={() => navigation.navigate('Parada', { parada })}
              />
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

function LineaParadaRow({
  parada,
  order,
  isLast,
  resaltar,
  onLayout,
  onOpen,
}: {
  parada: Parada;
  order: number;
  isLast: boolean;
  resaltar?: boolean;
  onLayout?: (y: number) => void;
  onOpen: () => void;
}) {
  const { accessibilityActions, onAccessibilityAction, fav } = useParadaActions(parada, onOpen);
  return (
    <Pressable
      style={[styles.row, !isLast && styles.divider, resaltar && styles.rowResaltada]}
      onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout.y) : undefined}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={etiquetaParadaRecorrido(parada, {
        tuParada: Boolean(resaltar),
        favorita: fav,
      })}
      accessibilityHint="Toca dos veces para abrir. En el rotor de acciones tienes el tiempo de cada línea."
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}>
      <View
        style={[styles.orderBadge, resaltar && styles.orderBadgeResaltada]}
        importantForAccessibility="no">
        <Text style={[styles.orderText, resaltar && styles.orderTextResaltada]}>{order}</Text>
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>
          {parada.stopName}
          {fav ? ' ★' : ''}
        </Text>
        <Text style={styles.rowMeta}>
          Parada {parada.stopCode}
          {resaltar ? ' · tu parada' : ''}
        </Text>
        {parada.enlaces ? (
          <Text style={styles.enlaces} numberOfLines={1}>
            Enlaces: {parada.enlaces}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: theme.bg },
  content: { paddingTop: 12, paddingHorizontal: 16, paddingBottom: 40, gap: 12 },
  header: { color: theme.textStrong, fontSize: 22, fontWeight: '700' },
  sentidoButton: {
    borderRadius: 12,
    backgroundColor: theme.primaryDark,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  sentidoText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  card: { backgroundColor: theme.card, borderRadius: 16, overflow: 'hidden' },
  note: { color: theme.textMuted, fontSize: 15 },
  row: {
    minHeight: 44,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  rowResaltada: { backgroundColor: theme.cardAlt },
  orderBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: theme.cardAlt,
    justifyContent: 'center',
    alignItems: 'center',
  },
  orderBadgeResaltada: { backgroundColor: theme.primary },
  orderText: { color: theme.textMuted, fontSize: 14, fontWeight: '700' },
  orderTextResaltada: { color: theme.bg },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { color: theme.textStrong, fontSize: 17, fontWeight: '600' },
  rowMeta: { color: theme.textMuted, fontSize: 13 },
  enlaces: { color: theme.text, fontSize: 13, marginTop: 2 },
});
