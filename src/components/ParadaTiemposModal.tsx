import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getTiempos } from '../services/tubasa';
import { useTubasa } from '../state/TubasaContext';
import { theme } from '../theme';
import { Parada, Tiempo } from '../types';
import { spokenTiempo } from '../utils/tiempos';

interface Props {
  visible: boolean;
  parada: Parada | undefined;
  onClose: () => void;
}

const AUTO_REFRESH_MS = 30_000;

export default function ParadaTiemposModal({ visible, parada, onClose }: Props) {
  const { isFavorite, addFavorite, removeFavorite, diaServicio } = useTubasa();
  const [times, setTimes] = useState<Tiempo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const paradaRef = useRef<Parada | undefined>(parada);
  paradaRef.current = parada;

  const load = useCallback(async (silent: boolean) => {
    const current = paradaRef.current;
    if (!current) {
      return;
    }
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const data = await getTiempos(current.stopCode);
      setTimes(data);
      setError('');
    } catch (err) {
      if (!silent) {
        setError(String((err as Error).message ?? err));
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!visible || !parada) {
      return;
    }
    setTimes([]);
    void load(false);
    const timer = setInterval(() => void load(true), AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, [visible, parada, load]);

  const fav = parada ? isFavorite(parada.stopCode) : false;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop} onAccessibilityEscape={onClose}>
        <View style={styles.sheet} accessibilityViewIsModal onAccessibilityEscape={onClose}>
          <View style={styles.grabber} importantForAccessibility="no" />

          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <Text style={styles.title} accessibilityRole="header">
                {parada?.stopName ?? 'Parada'}
              </Text>
              <Text style={styles.subtitle}>
                Parada {parada?.stopCode}
                {parada?.lineasPaso ? ` · ${parada.lineasPaso}` : ''}
              </Text>
            </View>
            <Pressable
              style={styles.closeButton}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar parada"
            >
              <Text style={styles.closeText}>Cerrar</Text>
            </Pressable>
          </View>

          <View style={styles.actionsRow}>
            <Pressable
              style={styles.secondaryButton}
              onPress={() => void load(false)}
              accessibilityRole="button"
              accessibilityLabel="Actualizar tiempos"
            >
              <Text style={styles.secondaryText}>Actualizar</Text>
            </Pressable>
            {parada ? (
              <Pressable
                style={[styles.secondaryButton, fav && styles.favActive]}
                onPress={() => (fav ? removeFavorite(parada.stopCode) : addFavorite(parada))}
                accessibilityRole="button"
                accessibilityLabel={fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              >
                <Text style={styles.secondaryText}>{fav ? '★ En favoritos' : '☆ Favorito'}</Text>
              </Pressable>
            ) : null}
          </View>

          <ScrollView>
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

            {loading && (
              <ActivityIndicator color={theme.primary} accessibilityLabel="Cargando tiempos" />
            )}
            {!loading && error ? <Text style={styles.note}>Error: {error}</Text> : null}
            {!loading && !error && times.length === 0 ? (
              <Text style={styles.note}>No hay autobuses próximos ahora mismo.</Text>
            ) : null}

            {times.map((t, index) => (
              <View
                key={`${t.linea}-${index}`}
                style={styles.timeRow}
                accessible
                accessibilityLabel={spokenTiempo(t)}
              >
                <Text style={styles.timeLinea}>{t.linea}</Text>
                <View style={styles.timeRight}>
                  <Text style={styles.timeMin}>{t.tiempoText || '—'}</Text>
                  <Text style={styles.timeDist}>{t.distanciaText}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingBottom: 24,
    maxHeight: '85%',
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: theme.border,
    marginTop: 8,
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
  },
  headerText: { flex: 1, gap: 2 },
  title: { color: theme.textStrong, fontSize: 22, fontWeight: '700' },
  subtitle: { color: theme.textMuted, fontSize: 14 },
  closeButton: {
    borderRadius: 12,
    backgroundColor: theme.primaryDark,
    paddingHorizontal: 16,
    minHeight: 44,
    justifyContent: 'center',
  },
  closeText: { color: '#ffffff', fontSize: 17, fontWeight: '600' },
  actionsRow: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
  secondaryButton: {
    flex: 1,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border,
    backgroundColor: theme.cardAlt,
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
    marginTop: 12,
    marginBottom: 8,
  },
  sectionHeader: {
    color: theme.text,
    fontSize: 18,
    fontWeight: '600',
  },
  diaTag: { color: theme.primary, fontSize: 13, fontWeight: '600' },
  note: { color: theme.textMuted, fontSize: 15, paddingVertical: 8 },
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
