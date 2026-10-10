import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { cancelarViaje, leerViajeActivo, ViajeActivo } from '../services/seguimientoViaje';

/** Cada cuánto se relee el viaje mientras la pantalla está delante. */
const REFRESCO_MS = 5_000;

/**
 * El viaje del aviso de bajada, releído al entrar en la pantalla, al volver a la app y
 * cada pocos segundos: lo avanza la tarea en segundo plano, que solo escribe en
 * AsyncStorage y no puede avisar a React.
 */
export function useViajeActivo() {
  const [viaje, setViaje] = useState<ViajeActivo | null>(null);

  const refrescar = useCallback(async () => {
    setViaje(await leerViajeActivo());
  }, []);

  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      const leer = () => {
        void leerViajeActivo().then((v) => vigente && setViaje(v));
      };
      leer();
      const temporizador = setInterval(leer, REFRESCO_MS);
      const sub = AppState.addEventListener('change', (estado) => {
        if (estado === 'active') {
          leer();
        }
      });
      return () => {
        vigente = false;
        clearInterval(temporizador);
        sub.remove();
      };
    }, []),
  );

  const cancelar = useCallback(async () => {
    await cancelarViaje();
    setViaje(null);
  }, []);

  return { viaje, refrescar, cancelar };
}
