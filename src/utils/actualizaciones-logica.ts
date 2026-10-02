// Lógica pura de las actualizaciones, sin imports nativos, para probarla con Jest. La
// fontanería (expo-updates, AsyncStorage, Alert) vive en actualizaciones.ts.

// Marcador para "corriendo el bundle incrustado" (Updates.updateId es null ahí).
export const INCRUSTADO = 'incrustado';

// Decide si hay que avisar de novedades comparando el id del update en marcha con el último
// que vio el usuario. La primera vez solo se memoriza: no se avisa de la versión que estrena
// el aviso. Volver al bundle incrustado (p. ej. tras un roll-back) tampoco es una novedad.
export function decidirAvisoNovedades(
  idGuardado: string | null,
  idActual: string,
): { avisar: boolean; idParaGuardar: string } {
  if (idGuardado === null) {
    return { avisar: false, idParaGuardar: idActual };
  }
  if (idActual !== idGuardado && idActual !== INCRUSTADO) {
    return { avisar: true, idParaGuardar: idActual };
  }
  return { avisar: false, idParaGuardar: idGuardado };
}
