import { RouteProp, useRoute } from '@react-navigation/native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import ParadaTiemposModal from '../components/ParadaTiemposModal';
import { LineasStackParamList } from '../navigation/types';
import { getParadasLinea } from '../services/tubasa';
import { useTubasa } from '../state/TubasaContext';
import { theme } from '../theme';
import { Parada } from '../types';

export default function LineaParadasScreen() {
  const route = useRoute<RouteProp<LineasStackParamList, 'LineaParadas'>>();
  const { linea } = route.params;
  const { isFavorite, addFavorite, removeFavorite } = useTubasa();

  const [paradas, setParadas] = useState<Parada[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sentido, setSentido] = useState<1 | 2>(1);
  const [openParada, setOpenParada] = useState<Parada | undefined>(undefined);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getParadasLinea(linea.id)
      .then((data) => {
        if (active) {
          setParadas(data);
        }
      })
      .catch((err) => {
        if (active) {
          setError(String((err as Error).message ?? err));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [linea.id]);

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
    [paradas, sentido, hayDosSentidos]
  );

  const destino = visibles.length > 0 ? visibles[visibles.length - 1].stopName : undefined;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      accessibilityLabel={`Paradas de la línea ${linea.lin}`}
    >
      <Text style={styles.title} accessibilityRole="header">
        Línea {linea.lin}
      </Text>
      <Text style={styles.desc}>{linea.descripcion}</Text>

      {hayDosSentidos && (
        <Pressable
          style={styles.sentidoButton}
          onPress={() => setSentido((s) => (s === 1 ? 2 : 1))}
          accessibilityRole="button"
          accessibilityLabel={`Cambiar sentido. Ahora: sentido ${sentido}${
            destino ? `, hacia ${destino}` : ''
          }`}
          accessibilityHint="Toca dos veces para ver el otro sentido"
        >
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
        <View style={styles.card}>
          {visibles.map((parada, i) => {
            const fav = isFavorite(parada.stopCode);
            return (
              <Pressable
                key={`${parada.stopCode}-${i}`}
                style={[styles.row, i < visibles.length - 1 && styles.divider]}
                onPress={() => setOpenParada(parada)}
                accessibilityRole="button"
                accessibilityLabel={
                  `Parada ${i + 1} de ${visibles.length}. ${parada.stopName}.` +
                  (parada.enlaces ? ` Enlaces: ${parada.enlaces}.` : '')
                }
                accessibilityHint="Toca dos veces para ver los tiempos de paso"
                accessibilityActions={[
                  {
                    name: fav ? 'quitarFavorito' : 'anadirFavorito',
                    label: fav ? 'Quitar de favoritos' : 'Añadir a favoritos',
                  },
                ]}
                onAccessibilityAction={(event) => {
                  if (event.nativeEvent.actionName === 'anadirFavorito') {
                    void addFavorite(parada);
                  } else if (event.nativeEvent.actionName === 'quitarFavorito') {
                    void removeFavorite(parada.stopCode);
                  }
                }}
              >
                <View style={styles.orderBadge} importantForAccessibility="no">
                  <Text style={styles.orderText}>{i + 1}</Text>
                </View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>
                    {parada.stopName}
                    {fav ? ' ★' : ''}
                  </Text>
                  <Text style={styles.rowMeta}>Parada {parada.stopCode}</Text>
                  {parada.enlaces ? (
                    <Text style={styles.enlaces} numberOfLines={1}>
                      Enlaces: {parada.enlaces}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      <ParadaTiemposModal
        visible={openParada !== undefined}
        parada={openParada}
        onClose={() => setOpenParada(undefined)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 20, paddingHorizontal: 16, paddingBottom: 40, gap: 12 },
  title: { color: theme.textStrong, fontSize: 28, fontWeight: '700' },
  desc: { color: theme.textMuted, fontSize: 15 },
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
  orderBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: theme.cardAlt,
    justifyContent: 'center',
    alignItems: 'center',
  },
  orderText: { color: theme.textMuted, fontSize: 14, fontWeight: '700' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { color: theme.textStrong, fontSize: 17, fontWeight: '600' },
  rowMeta: { color: theme.textMuted, fontSize: 13 },
  enlaces: { color: theme.text, fontSize: 13, marginTop: 2 },
});
