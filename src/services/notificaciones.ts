import * as Notifications from 'expo-notifications';
import { AccessibilityInfo } from 'react-native';

/**
 * Notificaciones locales: las lanza el propio teléfono. Cada aviso va además por
 * VoiceOver, que llega al momento si la app está delante.
 */

// Con la app en primer plano, iOS no enseña la notificación si no se le dice.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Pide permiso si hace falta. Devuelve si las notificaciones están permitidas. */
export async function asegurarPermisoNotificaciones(): Promise<boolean> {
  try {
    const actual = await Notifications.getPermissionsAsync();
    if (actual.granted) {
      return true;
    }
    if (!actual.canAskAgain) {
      return false;
    }
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Lanza una notificación inmediata y la anuncia por VoiceOver. */
export async function avisar(titulo: string, cuerpo: string): Promise<void> {
  AccessibilityInfo.announceForAccessibility(`${titulo}. ${cuerpo}`);
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: titulo,
        body: cuerpo,
        sound: true,
        // Para que suene con Concentración activada. Sin el entitlement time-sensitive
        // de app.json, iOS lo baja a un aviso normal sin decir nada.
        interruptionLevel: 'timeSensitive',
      },
      trigger: null,
    });
  } catch {
    // Si falla la notificación, al menos queda el anuncio de VoiceOver.
  }
}
