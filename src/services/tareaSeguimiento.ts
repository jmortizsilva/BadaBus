import { LocationObject } from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { procesarUbicacion, TAREA_SEGUIMIENTO } from './seguimientoViaje';

// defineTask tiene que ejecutarse al cargar el módulo, desde index.ts y antes de
// registerRootComponent: cuando iOS arranca la app en segundo plano para entregar una
// ubicación no monta App, y la tarea tiene que estar registrada igual.
TaskManager.defineTask(TAREA_SEGUIMIENTO, async ({ data, error }) => {
  if (error) {
    return;
  }
  const { locations } = (data ?? {}) as { locations?: LocationObject[] };
  const ultima = locations?.[locations.length - 1];
  if (ultima) {
    await procesarUbicacion(
      { lat: ultima.coords.latitude, lon: ultima.coords.longitude },
      Date.now(),
    );
  }
});
