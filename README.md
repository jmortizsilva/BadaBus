# Tubasa Badajoz

App para consultar los autobuses urbanos de Badajoz (**TUBASA**): líneas, paradas,
tiempos de paso en tiempo real y paradas favoritas. Mismo stack que EasyWeather
(**React Native + Expo + TypeScript**), pensada para ser **accesible con VoiceOver**.

## Datos

Usa la API interna del portal de tiempos de llegada de TUBASA (JSON, sin API key):

`http://tubasa.autobus.cloud/tiemposdellegada/api/`

| Endpoint | Uso en la app |
|----------|---------------|
| `?action=lineas` | Listado de líneas (pestaña Líneas) |
| `?action=paradas&linea=<id>` | Paradas de una línea (nombre, coordenadas) + índice global |
| `?action=correspondencias&linea=<id>` | Sentido (ida/vuelta), orden y transbordos de cada parada |
| `?action=tiempos&parada=<código>` | Tiempos de paso en tiempo real de una parada |

> ⚠️ Es una API **no oficial y sin documentar**; puede cambiar sin aviso. Las líneas
> y paradas (casi estáticas) se **cachean 7 días**; los tiempos se piden siempre en vivo.
> Va por **HTTP**: en iOS está permitida mediante la excepción ATS declarada en
> `app.json` (`NSExceptionDomains` → `tubasa.autobus.cloud`). Si en el futuro se quiere
> HTTPS + caché propia, se puede montar un proxy y cambiar `API_BASE` en
> `src/services/tubasa.ts`.

## Pestañas

1. **Inicio** — paradas favoritas (guardadas por su código) y paradas más cercanas por GPS.
   Cada fila precarga los tiempos para poder oírlos con el rotor de VoiceOver.
2. **Líneas** — listado de líneas → paradas de la línea, con botón para **cambiar de
   sentido** (ida/vuelta) → detalle de parada con sus tiempos de paso.
3. **Buscar** — busca una parada por nombre de calle o por su número, y consúltala o
   guárdala como favorita.

## Accesibilidad (VoiceOver)

- Pestañas nativas reales (`react-native-bottom-tabs` = `UITabBarController`).
- En Inicio, cada parada es un elemento **"ajustable"**: con flick vertical VoiceOver
  recorre los tiempos de paso **sin entrar** en la parada, y con las **acciones del rotor**
  se abre el detalle o se añade/quita de favoritos. El doble toque abre siempre el detalle.
- Etiquetas, encabezados, estados y anuncios (`announceForAccessibility`) en español;
  los tiempos se verbalizan en lenguaje natural ("Línea 5, en 9 minutos, a 2710 m").
- Objetivos táctiles de mínimo 44 pt y gesto de escape para cerrar el detalle.

## Desarrollo

Igual que EasyWeather: al usar código nativo (pestañas nativas), **Expo Go no vale**;
hace falta un *development build* con EAS (no requiere Mac).

1. `npm install`
2. `npm install -g eas-cli` y `eas login`
3. `eas build:configure` (solo la primera vez)
4. `eas device:create` (registra tu iPhone)
5. `eas build --profile development --platform ios`
6. Día a día: `npx expo start` y abre el QR con el development client instalado.

Comprobaciones locales sin dispositivo:

```
npm run typecheck        # tsc --noEmit
npx expo-doctor          # salud del proyecto
npx expo export --platform ios   # empaqueta el bundle (detecta errores de import)
```

## Estructura

```
src/
  services/tubasa.ts        Cliente de la API (4 endpoints + índice global de paradas)
  state/TubasaContext.tsx   Estado: favoritos, caché de líneas/paradas, ubicación
  hooks/useStopTimes.ts     Precarga de tiempos de varias paradas en paralelo
  components/
    ParadaRow.tsx           Fila de parada "ajustable" con acciones de rotor
    ParadaTiemposModal.tsx  Detalle de parada con tiempos en vivo (auto-refresco)
  screens/                  InicioScreen, LineasListScreen, LineaParadasScreen, BuscarScreen
  navigation/               Pestañas + stack de Líneas
  utils/                    distancia (haversine), formato de tiempos, texto
  theme.ts                  Paleta centralizada
```

## Pendiente

- **Iconos y splash**: ahora mismo son los de EasyWeather como placeholder
  (`assets/*.png`). Diseñar los propios de Tubasa.
- Opcional: mapa de paradas, avisos/incidencias, horarios por franjas (la API
  distingue laborable/sábado/domingo en `correspondencias`).
