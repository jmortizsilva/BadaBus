import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getTiempos } from '../services/tubasa';
import { useTubasa } from '../state/TubasaContext';
import { theme } from '../theme';
import { Linea, Parada, Tiempo } from '../types';
import { lineaCore } from '../utils/lineas';
import { spokenTiempo } from '../utils/tiempos';

type ParadaParams = { Parada: { parada: Parada } };
type Nav = NativeStackNavigationProp<{
  Parada: { parada: Parada };
  LineaParadas: { linea: Linea; resaltarParada?: string };
}>;

const AUTO_REFRESH_MS = 30_000;

export default function ParadaScreen() {
  const route = useRoute<RouteProp<ParadaParams, 'Parada'>>();
  const navigation = useNavigation<Nav>();
  const parada = route.params.parada;
  const { isFavorite, addFavorite, removeFavorite, diaServicio, lineas } = useTubasa();

  const [times, setTimes] = useState<Tiempo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const mounted = useRef(true);

  useLayoutEffect(() => {
    // La barra de navegación aporta el botón atrás nativo; dejamos el título vacío
    // porque la dirección se muestra grande en el cuerpo.
    navigation.setOptions({ title: '' });
  }, [navigation]);

  const load = useCallback(
    async (silent: boolean) => {
      if (!silent) {
        setLoading(true);
        setError('');
      }
      try {
        const data = await getTiempos(parada.stopCode);
        if (mounted.current) {
          setTimes(data);
          setError('');
        }
      } catch (err) {
        if (mounted.current && !silent) {
          setError(String((err as Error).message ?? err));
        }
      } finally {
        if (mounted.current && !silent) {
          setLoading(false);
        }
      }
    },
    [parada.stopCode],
  );

  // La primera carga va aquí y no por load(false): los estados iniciales ya
  // dicen "cargando", y llamar desde el efecto a algo que pone estado lo
  // prohíbe react-hooks/set-state-in-effect.
  useEffect(() => {
    mounted.current = true;
    getTiempos(parada.stopCode)
      .then((data) => {
        if (mounted.current) {
          setTimes(data);
        }
      })
      .catch((err) => {
        if (mounted.current) {
          setError(String((err as Error).message ?? err));
        }
      })
      .finally(() => {
        if (mounted.current) {
          setLoading(false);
        }
      });
    const timer = setInterval(() => void load(true), AUTO_REFRESH_MS);
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, [load, parada.stopCode]);

  const fav = isFavorite(parada.stopCode);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      accessibilityLabel={`Parada ${parada.stopName}`}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {parada.stopName}
        </Text>
        <Text style={styles.code}>Parada {parada.stopCode}</Text>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          style={styles.secondaryButton}
          onPress={() => void load(false)}
          accessibilityRole="button"
          accessibilityLabel="Actualizar tiempos">
          <Text style={styles.secondaryText}>Actualizar</Text>
        </Pressable>
        <Pressable
          style={[styles.secondaryButton, fav && styles.favActive]}
          onPress={() => (fav ? removeFavorite(parada.stopCode) : addFavorite(parada))}
          accessibilityRole="button"
          accessibilityLabel={fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}>
          <Text style={styles.secondaryText}>{fav ? '★ En favoritos' : '☆ Favorito'}</Text>
        </Pressable>
      </View>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionHeader} accessibilityRole="header">
          Próximos autobuses
        </Text>
        {diaServicio?.etiqueta ? (
          <Text style={styles.diaTag} accessibilityLabel={`Horario ${diaServicio.etiqueta}`}>
            {diaServicio.etiqueta}
          </Text>
        ) : null}
      </View>

      {loading && <ActivityIndicator color={theme.primary} accessibilityLabel="Cargando tiempos" />}

      {!loading && error ? (
        <View style={styles.errorBox} accessible accessibilityLabel={`Error: ${error}`}>
          <Text style={styles.note}>No se pudieron cargar los tiempos.</Text>
          <Pressable
            style={styles.secondaryButton}
            onPress={() => void load(false)}
            accessibilityRole="button"
            accessibilityLabel="Reintentar">
            <Text style={styles.secondaryText}>Reintentar</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !error && times.length === 0 ? (
        <Text style={styles.note}>No hay autobuses próximos ahora mismo.</Text>
      ) : null}

      {times.map((t, index) => {
        // Al pulsar una línea se abre su recorrido, en el sentido que pasa por
        // esta parada. Solo si la reconocemos en el listado de líneas.
        const linea = lineas.find((l) => lineaCore(l.lin) === lineaCore(t.linea));
        return (
          <Pressable
            key={`${t.linea}-${index}`}
            style={styles.timeRow}
            onPress={
              linea
                ? () =>
                    navigation.navigate('LineaParadas', {
                      linea,
                      resaltarParada: parada.stopCode,
                    })
                : undefined
            }
            disabled={!linea}
            accessible
            accessibilityRole={linea ? 'button' : undefined}
            accessibilityLabel={spokenTiempo(t)}
            accessibilityHint={
              linea ? 'Toca dos veces para ver el recorrido de esta línea' : undefined
            }>
            <Text style={styles.timeLinea}>{t.linea}</Text>
            <View style={styles.timeRight}>
              <Text style={styles.timeMin}>{t.tiempoText || '—'}</Text>
              <Text style={styles.timeDist}>{t.distanciaText}</Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: theme.bg },
  content: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },
  header: { paddingTop: 8, gap: 4 },
  title: { color: theme.textStrong, fontSize: 26, fontWeight: '700' },
  code: { color: theme.textMuted, fontSize: 15 },
  actionsRow: { flexDirection: 'row', gap: 12 },
  secondaryButton: {
    flex: 1,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border,
    backgroundColor: theme.card,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  favActive: { backgroundColor: theme.primaryDark, borderColor: theme.primary },
  secondaryText: { color: theme.text, fontSize: 15, fontWeight: '600' },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  sectionHeader: { color: theme.text, fontSize: 18, fontWeight: '600' },
  diaTag: { color: theme.primary, fontSize: 13, fontWeight: '600' },
  note: { color: theme.textMuted, fontSize: 15, paddingVertical: 8 },
  errorBox: { gap: 10 },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 44,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.border,
  },
  timeLinea: { color: theme.textStrong, fontSize: 17, fontWeight: '600', flexShrink: 1 },
  timeRight: { alignItems: 'flex-end' },
  timeMin: { color: theme.primary, fontSize: 17, fontWeight: '700' },
  timeDist: { color: theme.textMuted, fontSize: 13 },
});
