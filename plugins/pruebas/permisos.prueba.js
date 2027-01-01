const { expo } = require('../../app.json');

// Apple rechazó la 1.1.0 (4) con ITMS-90683: expo-location enlaza CoreMotion, y el texto del permiso
// es obligatorio aunque la app nunca lo pida. altool da la subida por buena; el rechazo llega después.
it('expo-location lleva el texto del permiso de movimiento', () => {
  const [, opciones] = expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-location');
  expect(typeof opciones.motionUsagePermission).toBe('string');
  expect(opciones.motionUsagePermission).not.toBe('');
});
