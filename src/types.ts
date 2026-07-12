export interface Linea {
  /** Identificador interno de la API (p.ej. "005_A"). */
  id: string;
  /** Etiqueta corta de la línea que ve el usuario (p.ej. "5", "C1", "M2"). */
  lin: string;
  nombre: string;
  descripcion: string;
  /** Colores de la línea (hex sin #) que devuelve la API. */
  colorFondo: string;
  colorTexto: string;
  orden: number;
}

export interface Parada {
  /** Código público de la parada; es lo que se guarda como favorito. */
  stopCode: string;
  stopName: string;
  lat?: number;
  lon?: number;
  /** Otras líneas que pasan por la parada, tal cual las da la API (p.ej. "L5, L7"). */
  lineasPaso?: string;
  secuencia?: number;
  /** Sólo al listar por línea: sentido (1 ida / 2 vuelta) y orden dentro del sentido. */
  sentido?: 1 | 2;
  ordenSentido?: number;
  /** Transbordos en la parada dentro del recorrido de una línea concreta. */
  enlaces?: string;
}

export interface Tiempo {
  /** Nombre de la línea que llega (p.ej. "LÍNEA 5"). */
  linea: string;
  tiempoText: string;
  minutos?: number;
  distanciaText: string;
  distanciaM?: number;
}
