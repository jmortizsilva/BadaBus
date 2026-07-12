import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import ParadaRow from '../components/ParadaRow';
import ParadaTiemposModal from '../components/ParadaTiemposModal';
import { useStopTimes } from '../hooks/useStopTimes';
import { useTubasa } from '../state/TubasaContext';
import { theme } from '../theme';
import { Parada } from '../types';
import { formatDistance } from '../utils/distance';

const NEARBY_LIMIT = 8;

export default function InicioScreen() {
  const {
    favorites,
    currentLocation,
    diaServicio,
    loadingLocation,
    loadingStops,
    stopsReady,
    refreshLocation,
    addFavorite,
    removeFavorite,
    nearbyStops,
    message,
  } = useTubasa();

  const [openParada, setOpenParada] = useState<Parada | undefined>(undefined);

  const nearby = useMemo(
    () => (currentLocation ? nearbyStops(NEARBY_LIMIT) : []),
    [currentLocation, nearbyStops]
  );

  // Códigos de todas las paradas visibles, para precargar sus tiempos.
  const codes = useMemo(() => {
    const set = new Set<string>();
    favorites.forEach((f) => set.add(f.stopCode));
    nearby.forEach((n) => set.add(n.parada.stopCode));
    return [...set];
  }, [favorites, nearby]);

  const { map, reload } = useStopTimes(codes);

  // Al entrar en la pestaña, refresca los tiempos (silencioso si ya hay datos).
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  return (
    <ScrollView contentContainerStyle={styles.content} accessibilityLabel="Pantalla Inicio">
      <Text style={styles.title} accessibilityRole="header">
        Inicio
      </Text>

      {diaServicio?.etiqueta ? (
        <View
          style={styles.diaBanner}
          accessible
          accessibilityLabel={`Horario activo: ${diaServicio.etiqueta}. Los tiempos mostrados son en tiempo real.`}
        >
          <Text style={styles.diaText}>🗓️ {diaServicio.etiqueta}</Text>
          <Text style={styles.diaSub}>Tiempos en tiempo real</Text>
        </View>
      ) : null}

      <Pressable
        style={styles.buttonPrimary}
        onPress={() => void refreshLocation()}
        accessibilityRole="button"
        accessibilityLabel="Actualizar mi ubicación"
        accessibilityHint="Usa el GPS para buscar las paradas más cercanas"
      >
        <Text style={styles.buttonText}>📍 Buscar paradas cercanas</Text>
      </Pressable>
      {(loadingLocation || loadingStops) && (
        <ActivityIndicator color={theme.primary} accessibilityLabel="Cargando" />
      )}

      <Text style={styles.sectionHeader} accessibilityRole="header">
        Paradas favoritas
      </Text>
      {favorites.length === 0 ? (
        <Text style={styles.note}>
          Aún no tienes favoritos. Añade paradas desde la pestaña Líneas o Buscar.
        </Text>
      ) : (
        <View style={styles.card}>
          {favorites.map((parada, i) => (
            <ParadaRow
              key={parada.stopCode}
              parada={parada}
              onOpen={() => setOpenParada(parada)}
              times={map[parada.stopCode]?.times}
              timesState={map[parada.stopCode]?.state ?? 'idle'}
              isLast={i === favorites.length - 1}
              extraActions={[
                {
                  name: 'quitarFavorito',
                  label: 'Quitar de favoritos',
                  run: () => void removeFavorite(parada.stopCode),
                },
              ]}
            />
          ))}
        </View>
      )}

      <Text style={styles.sectionHeader} accessibilityRole="header">
        Paradas cercanas
      </Text>
      {!currentLocation ? (
        <Text style={styles.note}>
          Pulsa "Buscar paradas cercanas" para ver las paradas a tu alrededor.
        </Text>
      ) : !stopsReady ? (
        <Text style={styles.note}>Preparando el listado de paradas…</Text>
      ) : nearby.length === 0 ? (
        <Text style={styles.note}>No se han encontrado paradas cerca.</Text>
      ) : (
        <View style={styles.card}>
          {nearby.map(({ parada, meters }, i) => (
            <ParadaRow
              key={parada.stopCode}
              parada={parada}
              onOpen={() => setOpenParada(parada)}
              times={map[parada.stopCode]?.times}
              timesState={map[parada.stopCode]?.state ?? 'idle'}
              distanceText={formatDistance(meters)}
              isLast={i === nearby.length - 1}
              extraActions={[
                {
                  name: 'anadirFavorito',
                  label: 'Añadir a favoritos',
                  run: () => void addFavorite(parada),
                },
              ]}
            />
          ))}
        </View>
      )}

      {message ? <Text style={styles.statusNote}>{message}</Text> : null}

      <ParadaTiemposModal
        visible={openParada !== undefined}
        parada={openParada}
        onClose={() => setOpenParada(undefined)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 24, paddingHorizontal: 16, paddingBottom: 40, gap: 14 },
  title: { color: theme.textStrong, fontSize: 34, fontWeight: '700' },
  buttonPrimary: {
    borderRadius: 12,
    backgroundColor: theme.primaryDark,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  buttonText: { color: '#ffffff', fontSize: 17, fontWeight: '600' },
  diaBanner: {
    backgroundColor: theme.card,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: theme.primary,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  diaText: { color: theme.textStrong, fontSize: 16, fontWeight: '700' },
  diaSub: { color: theme.textMuted, fontSize: 13 },
  sectionHeader: { color: theme.text, fontSize: 20, fontWeight: '600', marginTop: 6 },
  card: { backgroundColor: theme.card, borderRadius: 16, overflow: 'hidden' },
  note: { color: theme.textMuted, fontSize: 15 },
  statusNote: { color: theme.textMuted, fontSize: 13, marginTop: 8 },
});
