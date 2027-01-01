# BadaBus

App para consultar los autobuses urbanos de Badajoz (**TUBASA**): líneas, paradas,
tiempos de paso en tiempo real y paradas favoritas. Mismo stack que EasyWeather
(**React Native + Expo + TypeScript**), pensada para ser **accesible con VoiceOver**.

> Nombre visible: **BadaBus**. El `slug`/`bundleId` internos siguen siendo
> `tubasa-badajoz` / `com.jmortizsilva.tubasa` para no romper el proyecto EAS.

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

1. **Inicio** — paradas favoritas (guardadas por su código) y paradas cercanas por GPS.
   La ubicación se actualiza automáticamente al entrar. El radio de cercanas se
   configura en Ajustes.
2. **Líneas** — buscador de paradas (por nombre o número) + listado de líneas →
   paradas de la línea, con botón para **cambiar de sentido** (ida/vuelta) → detalle
   de parada con sus tiempos de paso.
3. **Ajustes** — radio de búsqueda de paradas cercanas y versión de la app.

## Accesibilidad (VoiceOver)

- Pestañas nativas reales (`UITabBarController`), con el navegador nativo de React
  Navigation (`@react-navigation/bottom-tabs/unstable`, sobre `react-native-screens`).
  **No usar `react-native-bottom-tabs`**: en iOS 26/27, con iconos, VoiceOver dejaba
  "seleccionada" cada pestaña ya visitada (callstack/react-native-bottom-tabs#590).
- **Acciones de rotor unificadas** en todas las listas de paradas (favoritas, cercanas
  y paradas de una línea): doble toque abre la parada; una acción por cada línea
  consulta y **anuncia su tiempo en vivo** (petición fresca en el momento); una acción
  añade/quita de favoritos.
- El detalle de parada es una **pantalla de navegación** con botón atrás nativo de iOS.
- Etiquetas, encabezados, estados y anuncios (`announceForAccessibility`) en español;
  los tiempos se verbalizan en lenguaje natural ("Línea 5, en 9 minutos, a 2710 m").
- Objetivos táctiles de mínimo 44 pt.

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
npm run verificar        # tipos, lint, pruebas y empaquetado del bundle de iOS
npx expo-doctor          # salud del proyecto
npm ci --include=dev     # lo mismo que ejecuta EAS
```

### Publicar en TestFlight desde el Mac

```
./publicar.sh             # comprueba, compila, firma y sube la compilación siguiente
./publicar.sh --solo-ipa  # se queda en el .ipa, sin subir
```

No usa EAS. Necesita Xcode, el llavero de firma y `~/.appstoreconnect/clave-api.json` con
`clave`, `emisor` y `equipo`. Tres cosas que no se ven a simple vista:

- **Escenas.** Compilada con Xcode 27, una app sin escenas se cierra al abrirla en iOS 27. Las
  conecta `plugins/ciclo-de-vida-por-escenas.js`, que para la compilación si Expo cambia su
  plantilla.
- **Canal.** Fuera de EAS nadie pone el canal de las actualizaciones por aire: va en `app.json`,
  en `updates.requestHeaders`.
- **Avisos urgentes.** La API de App Store Connect no sabe activar ese permiso. Lo activó Xcode
  al archivar, con firma automática y `-allowProvisioningUpdates`.
- **Permiso de movimiento.** La app no lo usa, pero `expo-location` lleva ese código y Apple
  rechaza la compilación si falta el texto (ITMS-90683).

Que la subida acabe bien no quiere decir que Apple la acepte: el rechazo llega después, por correo.

No lanzar dos compilaciones a la vez: `expo-modules-jsi` compila dentro de `node_modules` y se
pisan.

### Actualizaciones por aire (EAS Update)

`runtimeVersion` es **fija** (en `app.json`), no por huella: desde Windows la huella local
no coincide con la que calcula EAS y las actualizaciones se ignoran en silencio.

- **Por aire solo va JavaScript.** Si cambia algo nativo (subir de SDK, añadir un módulo,
  tocar permisos o plugins), se sube `runtimeVersion` y se compila de nuevo.
- Antes de publicar: rellenar `src/novedades.ts` (es lo que se lee al usuario tras
  actualizar) y dejar `git status` limpio, porque se publica la carpeta tal cual.

```
eas update --channel production --environment production --platform ios --message "..."
```

La app comprueba al abrir y al volver a primer plano, pregunta antes de reiniciar y cuenta
las novedades una vez aplicadas (`src/utils/actualizaciones.ts`).

## Estructura

```
src/
  services/tubasa.ts        Cliente de la API (4 endpoints + índice global de paradas)
  state/TubasaContext.tsx   Estado: favoritos, caché de líneas/paradas, ubicación, radio
  hooks/useParadaActions.ts Acciones de rotor unificadas de una fila de parada
  components/ParadaRow.tsx  Fila de parada (Inicio) con acciones de rotor
  screens/                  InicioHomeScreen, LineasListScreen, LineaParadasScreen,
                            ParadaScreen (detalle), AjustesScreen
  navigation/               Pestañas + stacks (Inicio, Líneas)
  utils/                    distancia (haversine), tiempos, líneas (rotor), texto
  theme.ts                  Paleta centralizada
```

## Lo que la API no da

La API solo tiene `lineas`, `paradas`, `tiempos` y `correspondencias`
(comprobado en octubre de 2026: cualquier otra acción devuelve "Acción no
válida"). De ahí salen dos ideas descartadas:

- **Horarios**: no hay horas de paso. Lo que `correspondencias` separa por
  laborable, sábado y domingo es el sentido, el orden de las paradas y los
  transbordos, y la app ya lo usa según el día.
- **Avisos e incidencias**: no hay endpoint. Habría que sacarlos de la web de
  TUBASA.

Un mapa de paradas sí se podría hacer (las paradas traen coordenadas), pero
pide una dependencia nueva y con VoiceOver aporta poco frente a la lista de
paradas cercanas.
