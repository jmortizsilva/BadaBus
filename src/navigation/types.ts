import { Linea, Parada } from '../types';

export type TabParamList = {
  Inicio: undefined;
  Lineas: undefined;
  Ajustes: undefined;
};

// Tanto Inicio como Líneas pueden abrir el detalle de una parada y, desde ahí, el
// recorrido de una línea. Por eso los dos stacks registran las mismas pantallas:
// así el botón atrás devuelve siempre al sitio del que se vino. `resaltarParada`
// es el código de parada de origen, para preseleccionar su sentido y marcarla.
export type InicioStackParamList = {
  InicioHome: undefined;
  Parada: { parada: Parada };
  LineaParadas: { linea: Linea; resaltarParada?: string };
};

export type LineasStackParamList = {
  LineasList: undefined;
  LineaParadas: { linea: Linea; resaltarParada?: string };
  Parada: { parada: Parada };
};
