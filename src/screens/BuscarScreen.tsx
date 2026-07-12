import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import ParadaTiemposModal from '../components/ParadaTiemposModal';
import { useTubasa } from '../state/TubasaContext';
import { theme } from '../theme';
import { Parada } from '../types';

export default function BuscarScreen() {
  const { ensureStops, loadingStops, stopsReady, searchStops, isFavorite, addFavorite, removeFavorite } =
    useTubasa();
  const [query, setQuery] = useState('');
  const [openParada, setOpenParada] = useState<Parada | undefined>(undefined);

  // Al entrar por primera vez, prepara el índice de paradas si hace falta.
  useFocusEffect(
    useCallback(() => {
      void ensureStops(false);
    }, [ensureStops])
  );

  const results = useMemo(() => searchStops(query, 30), [query, searchStops]);
  const isCode = /^\d+$/.test(query.trim());

  // Permite consultar un código exacto aunque no esté en el índice.
  const directCode: Parada | undefined =
    isCode && query.trim().length >= 1 && !results.some((r) => r.stopCode === query.trim())
      ? { stopCode: query.trim(), stopName: `Parada ${query.trim()}` }
      : undefined;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      accessibilityLabel="Pantalla Buscar parada"
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title} accessibilityRole="header">
        Buscar
      </Text>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Nombre de calle o código de parada"
        placeholderTextColor={theme.textMuted}
        style={styles.input}
        keyboardType="default"
        accessibilityLabel="Buscar parada"
        accessibilityHint="Escribe el nombre de una parada o su número"
        autoCorrect={false}
      />

      {loadingStops && !stopsReady && (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={theme.primary} accessibilityLabel="Preparando paradas" />
          <Text style={styles.note}>Preparando el listado de paradas…</Text>
        </View>
      )}

      {directCode && (
        <View style={styles.card}>
          <ResultRow
            parada={directCode}
            fav={isFavorite(directCode.stopCode)}
            onOpen={() => setOpenParada(directCode)}
            onToggleFav={() => void addFavorite(directCode)}
            isLast
          />
        </View>
      )}

      {results.length > 0 && (
        <View style={styles.card}>
          {results.map((parada, i) => (
            <ResultRow
              key={parada.stopCode}
              parada={parada}
              fav={isFavorite(parada.stopCode)}
              onOpen={() => setOpenParada(parada)}
              onToggleFav={() =>
                isFavorite(parada.stopCode)
                  ? void removeFavorite(parada.stopCode)
                  : void addFavorite(parada)
              }
              isLast={i === results.length - 1}
            />
          ))}
        </View>
      )}

      {stopsReady && query.trim().length >= 2 && results.length === 0 && !directCode && (
        <Text style={styles.note}>Sin resultados para "{query.trim()}".</Text>
      )}
      {query.trim().length < 2 && !directCode && (
        <Text style={styles.note}>
          Escribe al menos dos letras del nombre de la parada, o su número exacto.
        </Text>
      )}

      <ParadaTiemposModal
        visible={openParada !== undefined}
        parada={openParada}
        onClose={() => setOpenParada(undefined)}
      />
    </ScrollView>
  );
}

function ResultRow({
  parada,
  fav,
  onOpen,
  onToggleFav,
  isLast,
}: {
  parada: Parada;
  fav: boolean;
  onOpen: () => void;
  onToggleFav: () => void;
  isLast: boolean;
}) {
  return (
    <Pressable
      style={[styles.row, !isLast && styles.divider]}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={
        `${parada.stopName}. Parada ${parada.stopCode}.` +
        (parada.lineasPaso ? ` Líneas: ${parada.lineasPaso}.` : '') +
        (fav ? ' En favoritos.' : '')
      }
      accessibilityHint="Toca dos veces para ver los tiempos de paso"
      accessibilityActions={[
        { name: 'fav', label: fav ? 'Quitar de favoritos' : 'Añadir a favoritos' },
      ]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'fav') {
          onToggleFav();
        }
      }}
    >
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>
          {parada.stopName}
          {fav ? ' ★' : ''}
        </Text>
        <Text style={styles.rowMeta}>Parada {parada.stopCode}</Text>
        {parada.lineasPaso ? (
          <Text style={styles.lineas} numberOfLines={1}>
            {parada.lineasPaso}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 24, paddingHorizontal: 16, paddingBottom: 40, gap: 14 },
  title: { color: theme.textStrong, fontSize: 34, fontWeight: '700' },
  input: {
    borderRadius: 12,
    paddingHorizontal: 16,
    minHeight: 44,
    fontSize: 17,
    color: theme.textStrong,
    backgroundColor: theme.card,
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  card: { backgroundColor: theme.card, borderRadius: 16, overflow: 'hidden' },
  note: { color: theme.textMuted, fontSize: 15 },
  row: { minHeight: 44, paddingVertical: 12, paddingHorizontal: 16 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  rowText: { gap: 2 },
  rowTitle: { color: theme.textStrong, fontSize: 17, fontWeight: '600' },
  rowMeta: { color: theme.textMuted, fontSize: 13 },
  lineas: { color: theme.text, fontSize: 13, marginTop: 2 },
});
