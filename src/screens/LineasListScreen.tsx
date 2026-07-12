import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LineasStackParamList } from '../navigation/types';
import { useTubasa } from '../state/TubasaContext';
import { hexColor, theme } from '../theme';
import { Linea } from '../types';

export default function LineasListScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<LineasStackParamList, 'LineasList'>>();
  const { lineas, loadingLineas, refreshLineas } = useTubasa();

  useFocusEffect(
    useCallback(() => {
      void refreshLineas(false);
    }, [refreshLineas])
  );

  return (
    <ScrollView contentContainerStyle={styles.content} accessibilityLabel="Pantalla Líneas">
      <Text style={styles.title} accessibilityRole="header">
        Líneas
      </Text>

      {loadingLineas && lineas.length === 0 && (
        <ActivityIndicator color={theme.primary} accessibilityLabel="Cargando líneas" />
      )}
      {!loadingLineas && lineas.length === 0 && (
        <Text style={styles.note}>No se han podido cargar las líneas. Comprueba tu conexión.</Text>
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
    </ScrollView>
  );
}

function LineaRow({ linea, isLast, onPress }: { linea: Linea; isLast: boolean; onPress: () => void }) {
  const bg = hexColor(linea.colorFondo, theme.primaryDark);
  const fg = hexColor(linea.colorTexto, '#ffffff');
  return (
    <Pressable
      style={[styles.row, !isLast && styles.divider]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Línea ${linea.lin}. ${linea.descripcion}`}
      accessibilityHint="Toca dos veces para ver sus paradas"
    >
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
