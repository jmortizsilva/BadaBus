import { registerRootComponent } from 'expo';

// Antes que App: registra la tarea del aviso de bajada (ver el propio fichero).
import './src/services/tareaSeguimiento';
import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
