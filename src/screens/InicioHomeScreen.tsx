import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import ParadaRow from '../components/ParadaRow';
import { useViajeActivo } from '../hooks/useViajeActivo';
import { InicioStackParamList } from '../navigation/types';
import { useTubasa } from '../state/TubasaContext';
import { theme } from '../theme';
import { anunciarImportante } from '../utils/anuncios';
import { formatDistance } from '../utils/distance';
import { textoViaje } from '../utils/textosViaje';

type Nav = NativeStackNavigationProp<InicioStackParamList, 'InicioHome'>;

export default function InicioHomeScreen() {
  const navigation = useNavigation<Nav>();
  const {
    favorites,
    currentLocation,
    diaServicio,
    searchRadiusM,
    loadingLocation,
    loadingStops,
    stopsReady,
    refreshLocation,
    nearbyStops,
    message,
  } = useTubasa();
  const { viaje, cancelar } = useViajeActivo();

  // La ubicación se actualiza automáticamente al entrar en Inicio (silencioso: no
  // pide permiso ni molesta si aún no se ha concedido; para eso está el botón).
  useFocusEffect(
    useCallback(() => {
      void refreshLocation({ silent: true });
    }, [refreshLocation]),
  );

  const nearby = useMemo(
    () => (currentLocation ? nearbyStops() : []),
    [currentLocation, nearbyStops],
  );

  return (
    <ScrollView contentContainerStyle={styles.content} accessibilityLabel="Pantalla Inicio">
      <Text style={styles.title} accessibilityRole="header">
        Inicio
      </Text>

      {viaje ? (
        <View style={styles.viajeBanner}>
          {/* La etiqueta sin el emoji: si no, VoiceOver lee "campana" delante. */}
          <Text style={styles.viajeText} accessibilityLabel={textoViaje(viaje)}>
            🔔 {textoViaje(viaje)}
          </Text>
          <Pressable
            style={styles.viajeBoton}
            onPress={() => {
              const activo = viaje.estado === 'activo';
              void cancelar().then(() => activo && anunciarImportante('Aviso cancelado'));
            }}
            accessibilityRole="button">
            <Text style={styles.viajeBotonText}>
              {viaje.estado === 'activo' ? 'Cancelar aviso' : 'Cerrar'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {diaServicio?.etiqueta ? (
        <View
          style={styles.diaBanner}
          accessible
          accessibilityLabel={`Horario activo: ${diaServicio.etiqueta}`}>
          <Text style={styles.diaText}>🗓️ {diaServicio.etiqueta}</Text>
        </View>
      ) : null}

      <Pressable
        style={styles.buttonPrimary}
        onPress={() => void refreshLocation()}
        accessibilityRole="button"
        accessibilityLabel="Actualizar mi ubicación"
        accessibilityHint="Usa el GPS para buscar las paradas más cercanas">
        <Text style={styles.buttonText}>📍 Actualizar ubicación</Text>
      </Pressable>
      {(loadingLocation || loadingStops) && (
        <ActivityIndicator color={theme.primary} accessibilityLabel="Cargando" />
      )}

      <Text style={styles.sectionHeader} accessibilityRole="header">
        Paradas favoritas
      </Text>
      {favorites.length === 0 ? (
        <Text style={styles.note}>
          Aún no tienes favoritos. Añádelos desde la pestaña Líneas o desde una parada.
        </Text>
      ) : (
        <View style={styles.card}>
          {favorites.map((parada, i) => (
            <ParadaRow
              key={parada.stopCode}
              parada={parada}
              onOpen={() => navigation.navigate('Parada', { parada })}
              isLast={i === favorites.length - 1}
            />
          ))}
        </View>
      )}

      <Text style={styles.sectionHeader} accessibilityRole="header">
        Paradas cercanas
      </Text>
      {!currentLocation ? (
        <Text style={styles.note}>
          {'Pulsa "Actualizar ubicación" para ver las paradas a tu alrededor.'}
        </Text>
      ) : !stopsReady ? (
        <Text style={styles.note}>Preparando el listado de paradas…</Text>
      ) : nearby.length === 0 ? (
        <Text style={styles.note}>
          No hay paradas en un radio de {formatDistance(searchRadiusM)}. Puedes ampliarlo en
          Ajustes.
        </Text>
      ) : (
        <View style={styles.card}>
          {nearby.map(({ parada, meters }, i) => (
            <ParadaRow
              key={parada.stopCode}
              parada={parada}
              onOpen={() => navigation.navigate('Parada', { parada })}
              distanceText={formatDistance(meters)}
              isLast={i === nearby.length - 1}
            />
          ))}
        </View>
      )}

      {message ? <Text style={styles.statusNote}>{message}</Text> : null}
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
  },
  diaText: { color: theme.textStrong, fontSize: 16, fontWeight: '700' },
  viajeBanner: {
    backgroundColor: theme.card,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: theme.primary,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 10,
  },
  viajeText: { color: theme.textStrong, fontSize: 16, fontWeight: '600' },
  viajeBoton: {
    borderRadius: 10,
    backgroundColor: theme.cardAlt,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  viajeBotonText: { color: theme.textStrong, fontSize: 16, fontWeight: '600' },
  sectionHeader: { color: theme.text, fontSize: 20, fontWeight: '600', marginTop: 6 },
  card: { backgroundColor: theme.card, borderRadius: 16, overflow: 'hidden' },
  note: { color: theme.textMuted, fontSize: 15 },
  statusNote: { color: theme.textMuted, fontSize: 13, marginTop: 8 },
});
