import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo, Alert } from 'react-native';
import { DiaServicio, getAllStops, getDiaServicio, getLineas } from '../services/tubasa';
import { Linea, Parada } from '../types';
import { haversineMeters } from '../utils/distance';

const STORAGE_FAVORITES = 'tubasa.favorites.v1';
const STORAGE_LINEAS = 'tubasa.lineas.v1';
const STORAGE_LINEAS_TS = 'tubasa.lineas.ts.v1';
const STORAGE_STOPS = 'tubasa.stops.v1';
const STORAGE_STOPS_TS = 'tubasa.stops.ts.v1';
const STORAGE_LOCATION = 'tubasa.location.v1';
const STORAGE_RADIUS = 'tubasa.radius.v1';

// Las líneas y las paradas son casi estáticas: caché larga (7 días) para no
// machacar la API interna. Los tiempos de paso NO se cachean (siempre en vivo).
const STATIC_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Radios de búsqueda de paradas cercanas (metros) que ofrece Ajustes.
export const RADIUS_OPTIONS = [300, 500, 1000, 1500, 2000, 3000];
export const DEFAULT_RADIUS = 500;
// Tope de paradas cercanas para no generar listas enormes con radios grandes.
const NEARBY_CAP = 40;

export interface CurrentLocation {
  lat: number;
  lon: number;
  name?: string;
}

export interface NearbyStop {
  parada: Parada;
  meters: number;
}

interface TubasaContextValue {
  lineas: Linea[];
  favorites: Parada[];
  currentLocation: CurrentLocation | undefined;
  diaServicio: DiaServicio | undefined;
  searchRadiusM: number;
  loadingLineas: boolean;
  loadingStops: boolean;
  loadingLocation: boolean;
  stopsReady: boolean;
  message: string;
  refreshLineas: (force?: boolean) => Promise<void>;
  ensureStops: (force?: boolean) => Promise<void>;
  refreshLocation: (opts?: { silent?: boolean }) => Promise<void>;
  setSearchRadiusM: (meters: number) => Promise<void>;
  isFavorite: (stopCode: string) => boolean;
  addFavorite: (parada: Parada) => Promise<void>;
  removeFavorite: (stopCode: string) => Promise<void>;
  findStop: (stopCode: string) => Parada | undefined;
  searchStops: (query: string, limit?: number) => Parada[];
  nearbyStops: () => NearbyStop[];
}

const TubasaContext = createContext<TubasaContextValue | undefined>(undefined);

export function TubasaProvider({ children }: { children: ReactNode }) {
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [stops, setStops] = useState<Parada[]>([]);
  const [favorites, setFavorites] = useState<Parada[]>([]);
  const [currentLocation, setCurrentLocation] = useState<CurrentLocation | undefined>(undefined);
  const [diaServicio, setDiaServicio] = useState<DiaServicio | undefined>(undefined);
  const [searchRadiusM, setSearchRadiusState] = useState<number>(DEFAULT_RADIUS);
  const [loadingLineas, setLoadingLineas] = useState(false);
  const [loadingStops, setLoadingStops] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [message, setMessage] = useState('');

  // Refs para leer el estado más reciente dentro de callbacks sin recrearlos.
  // Se actualizan en un efecto: escribir un ref durante el render lo prohíbe
  // react-hooks/refs desde el SDK 57.
  const lineasRef = useRef<Linea[]>([]);
  const stopsRef = useRef<Parada[]>([]);
  useEffect(() => {
    lineasRef.current = lineas;
  }, [lineas]);
  useEffect(() => {
    stopsRef.current = stops;
  }, [stops]);

  // Anuncia por VoiceOver cualquier mensaje de estado nuevo.
  useEffect(() => {
    if (message.trim()) {
      void AccessibilityInfo.announceForAccessibility(message);
    }
  }, [message]);

  // Tipo de día de servicio activo (laborable/sábado/domingo/festivo). Lo reporta
  // el servidor del operador, así que respeta festivos. Se refresca al cambiar las
  // líneas (una vez al día basta, pero es barato).
  const primeraLineaId = lineas[0]?.id;
  useEffect(() => {
    if (!primeraLineaId) {
      return;
    }
    let active = true;
    getDiaServicio(primeraLineaId).then((dia) => {
      if (active && dia) {
        setDiaServicio(dia);
      }
    });
    return () => {
      active = false;
    };
  }, [primeraLineaId]);

  const refreshLineas = useCallback(async (force = false) => {
    if (!force) {
      const ts = Number((await AsyncStorage.getItem(STORAGE_LINEAS_TS)) ?? 0);
      if (lineasRef.current.length > 0 && Date.now() - ts < STATIC_TTL_MS) {
        return;
      }
    }
    setLoadingLineas(true);
    try {
      const data = await getLineas();
      setLineas(data);
      await Promise.all([
        AsyncStorage.setItem(STORAGE_LINEAS, JSON.stringify(data)),
        AsyncStorage.setItem(STORAGE_LINEAS_TS, String(Date.now())),
      ]);
    } catch (error) {
      if (lineasRef.current.length === 0) {
        setMessage(`No se pudieron cargar las líneas: ${errText(error)}`);
      }
    } finally {
      setLoadingLineas(false);
    }
  }, []);

  // Carga inicial desde caché.
  useEffect(() => {
    const load = async () => {
      const [favRaw, lineasRaw, stopsRaw, locRaw, radiusRaw] = await Promise.all([
        AsyncStorage.getItem(STORAGE_FAVORITES),
        AsyncStorage.getItem(STORAGE_LINEAS),
        AsyncStorage.getItem(STORAGE_STOPS),
        AsyncStorage.getItem(STORAGE_LOCATION),
        AsyncStorage.getItem(STORAGE_RADIUS),
      ]);
      parseInto(favRaw, setFavorites);
      parseInto(lineasRaw, setLineas);
      parseInto(stopsRaw, setStops);
      const radius = Number(radiusRaw);
      if (Number.isFinite(radius) && radius > 0) {
        setSearchRadiusState(radius);
      }
      if (locRaw) {
        try {
          const parsed = JSON.parse(locRaw) as CurrentLocation;
          if (parsed?.lat !== undefined && parsed?.lon !== undefined) {
            setCurrentLocation(parsed);
          }
        } catch {
          // ignora caché corrupta
        }
      }
      // Refresca líneas si la caché está vacía o caducada.
      void refreshLineas(false);
    };
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ensureStops = useCallback(async (force = false) => {
    if (!force) {
      const ts = Number((await AsyncStorage.getItem(STORAGE_STOPS_TS)) ?? 0);
      if (stopsRef.current.length > 0 && Date.now() - ts < STATIC_TTL_MS) {
        return;
      }
    }
    // Necesitamos las líneas para recorrer sus paradas.
    let baseLineas = lineasRef.current;
    if (baseLineas.length === 0) {
      try {
        baseLineas = await getLineas();
        setLineas(baseLineas);
      } catch {
        setMessage('No se pudo preparar el listado de paradas.');
        return;
      }
    }
    setLoadingStops(true);
    try {
      const data = await getAllStops(baseLineas);
      if (data.length > 0) {
        setStops(data);
        await Promise.all([
          AsyncStorage.setItem(STORAGE_STOPS, JSON.stringify(data)),
          AsyncStorage.setItem(STORAGE_STOPS_TS, String(Date.now())),
        ]);
      }
    } catch (error) {
      if (stopsRef.current.length === 0) {
        setMessage(`No se pudieron cargar las paradas: ${errText(error)}`);
      }
    } finally {
      setLoadingStops(false);
    }
  }, []);

  // silent=true: refresco automático al entrar en Inicio. No pide permiso si aún no
  // se ha concedido (para no molestar en cada foco) ni muestra spinner/anuncios.
  const refreshLocation = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent ?? false;
      try {
        let permission = await Location.getForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          if (silent) {
            return;
          }
          permission = await Location.requestForegroundPermissionsAsync();
          if (permission.status !== 'granted') {
            Alert.alert(
              'Permiso denegado',
              'Necesito permiso de ubicación para mostrarte las paradas más cercanas.',
            );
            return;
          }
        }
        if (!silent) {
          setLoadingLocation(true);
        }
        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        let name: string | undefined;
        try {
          const geocoded = await Location.reverseGeocodeAsync({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
          name = geocoded[0]?.street ?? geocoded[0]?.city ?? undefined;
        } catch {
          // la geocodificación inversa es opcional
        }
        const loc: CurrentLocation = {
          lat: position.coords.latitude,
          lon: position.coords.longitude,
          name,
        };
        setCurrentLocation(loc);
        await AsyncStorage.setItem(STORAGE_LOCATION, JSON.stringify(loc));
        void ensureStops(false);
        if (!silent) {
          setMessage('Ubicación actualizada. Mostrando paradas cercanas.');
        }
      } catch (error) {
        if (!silent) {
          setMessage(`Error con la ubicación: ${errText(error)}`);
        }
      } finally {
        if (!silent) {
          setLoadingLocation(false);
        }
      }
    },
    [ensureStops],
  );

  const setSearchRadiusM = useCallback(async (meters: number) => {
    setSearchRadiusState(meters);
    await AsyncStorage.setItem(STORAGE_RADIUS, String(meters));
  }, []);

  const persistFavorites = useCallback(async (next: Parada[]) => {
    setFavorites(next);
    await AsyncStorage.setItem(STORAGE_FAVORITES, JSON.stringify(next));
  }, []);

  const isFavorite = useCallback(
    (stopCode: string) => favorites.some((f) => f.stopCode === stopCode),
    [favorites],
  );

  const addFavorite = useCallback(
    async (parada: Parada) => {
      if (favorites.some((f) => f.stopCode === parada.stopCode)) {
        return;
      }
      // Enriquecemos con el índice global si tenemos datos mejores (nombre/coords).
      const known = stopsRef.current.find((s) => s.stopCode === parada.stopCode);
      const merged: Parada = {
        stopCode: parada.stopCode,
        stopName: parada.stopName || known?.stopName || `Parada ${parada.stopCode}`,
        lat: parada.lat ?? known?.lat,
        lon: parada.lon ?? known?.lon,
        lineasPaso: parada.lineasPaso ?? known?.lineasPaso,
      };
      await persistFavorites([...favorites, merged]);
      setMessage(`${merged.stopName} añadida a favoritos.`);
    },
    [favorites, persistFavorites],
  );

  const removeFavorite = useCallback(
    async (stopCode: string) => {
      const removed = favorites.find((f) => f.stopCode === stopCode);
      await persistFavorites(favorites.filter((f) => f.stopCode !== stopCode));
      if (removed) {
        setMessage(`${removed.stopName} quitada de favoritos.`);
      }
    },
    [favorites, persistFavorites],
  );

  const findStop = useCallback(
    (stopCode: string) =>
      stopsRef.current.find((s) => s.stopCode === stopCode) ??
      favorites.find((f) => f.stopCode === stopCode),
    [favorites],
  );

  const searchStops = useCallback((query: string, limit = 25): Parada[] => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) {
      return [];
    }
    const isCode = /^\d+$/.test(q);
    const scored = stopsRef.current.filter((s) => {
      if (isCode && s.stopCode.startsWith(q)) {
        return true;
      }
      return s.stopName.toLowerCase().includes(q) || s.stopCode === q;
    });
    return scored.slice(0, limit);
  }, []);

  const nearbyStops = useCallback((): NearbyStop[] => {
    const loc = currentLocation;
    if (!loc) {
      return [];
    }
    return stopsRef.current
      .filter((s) => s.lat !== undefined && s.lon !== undefined)
      .map((parada) => ({
        parada,
        meters: haversineMeters(loc.lat, loc.lon, parada.lat!, parada.lon!),
      }))
      .filter((n) => n.meters <= searchRadiusM)
      .sort((a, b) => a.meters - b.meters)
      .slice(0, NEARBY_CAP);
  }, [currentLocation, searchRadiusM]);

  const value = useMemo<TubasaContextValue>(
    () => ({
      lineas,
      favorites,
      currentLocation,
      diaServicio,
      searchRadiusM,
      loadingLineas,
      loadingStops,
      loadingLocation,
      stopsReady: stops.length > 0,
      message,
      refreshLineas,
      ensureStops,
      refreshLocation,
      setSearchRadiusM,
      isFavorite,
      addFavorite,
      removeFavorite,
      findStop,
      searchStops,
      nearbyStops,
    }),
    [
      lineas,
      favorites,
      currentLocation,
      diaServicio,
      searchRadiusM,
      loadingLineas,
      loadingStops,
      loadingLocation,
      stops.length,
      message,
      refreshLineas,
      ensureStops,
      refreshLocation,
      setSearchRadiusM,
      isFavorite,
      addFavorite,
      removeFavorite,
      findStop,
      searchStops,
      nearbyStops,
    ],
  );

  return <TubasaContext.Provider value={value}>{children}</TubasaContext.Provider>;
}

export function useTubasa(): TubasaContextValue {
  const context = useContext(TubasaContext);
  if (!context) {
    throw new Error('useTubasa debe usarse dentro de TubasaProvider');
  }
  return context;
}

function parseInto<T>(raw: string | null, setter: (value: T) => void) {
  if (!raw) {
    return;
  }
  try {
    const parsed = JSON.parse(raw) as T;
    if (Array.isArray(parsed) ? parsed.length >= 0 : parsed) {
      setter(parsed);
    }
  } catch {
    // ignora caché corrupta
  }
}

function errText(error: unknown): string {
  return String((error as Error)?.message ?? error);
}
