import { Linea } from '../types';

export type TabParamList = {
  Inicio: undefined;
  Lineas: undefined;
  Buscar: undefined;
};

export type LineasStackParamList = {
  LineasList: undefined;
  LineaParadas: { linea: Linea };
};
