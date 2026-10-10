import { Parada } from '../types';

/**
 * Lo que lee VoiceOver en una fila del recorrido de una línea. El número de parada va
 * siempre: en pantalla se ve debajo del nombre, y sin él en la etiqueta la parada no
 * tenía número para quien usa lector de pantalla.
 */
export function etiquetaParadaRecorrido(
  parada: Pick<Parada, 'stopName' | 'stopCode' | 'enlaces'>,
  opciones: { tuParada: boolean; favorita: boolean },
): string {
  return (
    `${opciones.tuParada ? 'Tu parada. ' : ''}${parada.stopName}. Parada ${parada.stopCode}.` +
    (parada.enlaces ? ` Enlaces: ${parada.enlaces}.` : '') +
    (opciones.favorita ? ' En favoritos.' : '')
  );
}
