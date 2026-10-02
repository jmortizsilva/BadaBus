import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { useCallback, useEffect, useRef } from 'react';
import { AccessibilityInfo, Alert, AppState } from 'react-native';
import { NOVEDADES } from '../novedades';
import { decidirAvisoNovedades, INCRUSTADO } from './actualizaciones-logica';

const STORAGE_ULTIMO_UPDATE = 'tubasa.updates.lastId.v1';

async function instalarActualizacion(): Promise<void> {
  try {
    // Durante la descarga no hay nada en pantalla: el anuncio es lo único que oye VoiceOver.
    AccessibilityInfo.announceForAccessibility('Descargando la actualización.');
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
  } catch {
    AccessibilityInfo.announceForAccessibility('No se ha podido instalar la actualización.');
    Alert.alert(
      'Actualización',
      'No se ha podido instalar la actualización. Se reintentará más tarde.',
    );
  }
}

// Por defecto expo-updates aplica las actualizaciones en silencio en el siguiente arranque, y
// con lector de pantalla no hay forma de saber qué ha cambiado. Esto pregunta antes de
// reiniciar y cuenta las novedades una vez aplicadas.
export function useActualizaciones(): void {
  const comprobando = useRef(false);

  useEffect(() => {
    void (async () => {
      const idActual = Updates.updateId ?? INCRUSTADO;
      const idGuardado = await AsyncStorage.getItem(STORAGE_ULTIMO_UPDATE);
      const { avisar, idParaGuardar } = decidirAvisoNovedades(idGuardado, idActual);
      if (idParaGuardar !== idGuardado) {
        await AsyncStorage.setItem(STORAGE_ULTIMO_UPDATE, idParaGuardar);
      }
      // El Alert lo lee VoiceOver al recibir el foco; no hace falta anuncio aparte.
      if (avisar && NOVEDADES.length > 0) {
        Alert.alert('Novedades', NOVEDADES.map((n) => `• ${n}`).join('\n'));
      }
    })();
  }, []);

  const comprobar = useCallback(async () => {
    // En desarrollo Updates.isEnabled es false. El flag evita dos comprobaciones solapadas
    // cuando abrir y volver a primer plano llegan casi a la vez.
    if (!Updates.isEnabled || comprobando.current) {
      return;
    }
    comprobando.current = true;
    try {
      const resultado = await Updates.checkForUpdateAsync();
      if (resultado.isAvailable) {
        Alert.alert(
          'Nueva versión disponible',
          'La app se reiniciará para instalarla. Si no, se instalará en el próximo arranque.',
          [
            { text: 'Ahora no', style: 'cancel' },
            { text: 'Instalar', onPress: () => void instalarActualizacion() },
          ],
        );
      }
    } catch {
      // Sin red: se reintenta al volver a primer plano.
    } finally {
      comprobando.current = false;
    }
  }, []);

  useEffect(() => {
    void comprobar();
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') {
        void comprobar();
      }
    });
    return () => sub.remove();
  }, [comprobar]);
}
