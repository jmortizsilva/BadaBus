import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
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
import ParadaRow from '../components/ParadaRow';
import { LineasStackParamList } from '../navigation/types';
import { useTubasa } from '../state/TubasaContext';
import { hexColor, theme } from '../theme';
import { Linea, Parada } from '../types';

type Nav = NativeStackNavigationProp<LineasStackParamList, 'LineasList'>;

export default function LineasListScreen() {
  const navigation = useNavigation<Nav>();
  const {
    lineas,
    loadingLineas,
    refreshLineas,
    ensureStops,
    loadingStops,
    stopsReady,
    searchStops,
  } = useTubasa();
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      void refreshLineas(false);
      void ensureStops(false);
    }, [refreshLineas, ensureStops]),
  );

  const q = query.trim();
  const searching = q.length >= 2;
  const results = useMemo(() => (searching ? searchStops(q, 30) : []), [searching, q, searchStops]);
  const isCode = /^\d+$/.test(q);
  const directCode: Parada | undefined =
    isCode && q.length >= 1 && !results.some((r) => r.stopCode === q)
      ? { stopCode: q, stopName: `Parada ${q}` }
      : undefined;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      accessibilityLabel="Pantalla Líneas"
      keyboardShouldPersistTaps="handled">
      <Text style={styles.title} accessibilityRole="header">
        Líneas
      </Text>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Buscar parada por nombre o número"
        placeholderTextColor={theme.textMuted}
        style={styles.input}
        accessibilityLabel="Buscar parada"
        accessibilityHint="Escribe el nombre de una parada o su número para consultarla"
        autoCorrect={false}
      />

      {searching ? (
        <>
          {loadingStops && !stopsReady && (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={theme.primary} accessibilityLabel="Preparando paradas" />
              <Text style={styles.note}>Preparando el listado de paradas…</Text>
            </View>
          )}

          {(directCode || results.length > 0) && (
            <View style={styles.card}>
              {directCode ? (
                <ParadaRow
                  parada={directCode}
                  onOpen={() => navigation.navigate('Parada', { parada: directCode })}
                  isLast={results.length === 0}
                />
              ) : null}
              {results.map((parada, i) => (
                <ParadaRow
                  key={parada.stopCode}
                  parada={parada}
                  onOpen={() => navigation.navigate('Parada', { parada })}
                  isLast={i === results.length - 1}
                />
              ))}
            </View>
          )}

          {stopsReady && results.length === 0 && !directCode && (
            <Text style={styles.note}>{`Sin resultados para "${q}".`}</Text>
          )}
        </>
      ) : (
        <>
          {loadingLineas && lineas.length === 0 && (
            <ActivityIndicator color={theme.primary} accessibilityLabel="Cargando líneas" />
          )}
          {!loadingLineas && lineas.length === 0 && (
            <Text style={styles.note}>
              No se han podido cargar las líneas. Comprueba tu conexión.
            </Text>
          )}
          <View style={styles.card}>
            {lineas.map((linea, i) => (
              <LineaRow
                key={linea.id}
                linea={linea}
                isLast={i === lineas.length - 1}
                onPress={() => navigation.navigate('LineaParadas', { linea })}
              />
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

function LineaRow({
  linea,
  isLast,
  onPress,
}: {
  linea: Linea;
  isLast: boolean;
  onPress: () => void;
}) {
  const bg = hexColor(linea.colorFondo, theme.primaryDark);
  const fg = hexColor(linea.colorTexto, '#ffffff');
  return (
    <Pressable
      style={[styles.row, !isLast && styles.divider]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Línea ${linea.lin}. ${linea.descripcion}`}
      accessibilityHint="Toca dos veces para ver sus paradas">
      <View style={[styles.badge, { backgroundColor: bg }]} importantForAccessibility="no">
        <Text style={[styles.badgeText, { color: fg }]}>{linea.lin}</Text>
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>Línea {linea.lin}</Text>
        <Text style={styles.rowDesc} numberOfLines={2}>
          {linea.descripcion}
        </Text>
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
  row: {
    minHeight: 44,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  badge: {
    minWidth: 46,
    height: 46,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  badgeText: { fontSize: 18, fontWeight: '800' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { color: theme.textStrong, fontSize: 17, fontWeight: '600' },
  rowDesc: { color: theme.textMuted, fontSize: 14 },
});
