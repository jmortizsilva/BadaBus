import { createNativeBottomTabNavigator } from '@bottom-tabs/react-navigation';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import LineasStack from './src/navigation/LineasStack';
import { TabParamList } from './src/navigation/types';
import BuscarScreen from './src/screens/BuscarScreen';
import InicioScreen from './src/screens/InicioScreen';
import { TubasaProvider } from './src/state/TubasaContext';
import { theme } from './src/theme';

const Tab = createNativeBottomTabNavigator<TabParamList>();

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: theme.bg,
    card: theme.card,
    border: theme.border,
    primary: theme.primary,
    text: theme.text,
  },
};

export default function App() {
  return (
    <TubasaProvider>
      <StatusBar style="light" />
      <NavigationContainer theme={navigationTheme}>
        <Tab.Navigator
          tabBarStyle={{ backgroundColor: theme.card }}
          tabBarActiveTintColor={theme.primary}
          tabBarInactiveTintColor={theme.textMuted}
        >
          <Tab.Screen
            name="Inicio"
            component={InicioScreen}
            options={{
              tabBarLabel: 'Inicio',
              tabBarIcon: () => ({ sfSymbol: 'star.fill' }),
            }}
          />
          <Tab.Screen
            name="Lineas"
            component={LineasStack}
            options={{
              tabBarLabel: 'Líneas',
              tabBarIcon: () => ({ sfSymbol: 'bus.fill' }),
            }}
          />
          <Tab.Screen
            name="Buscar"
            component={BuscarScreen}
            options={{
              tabBarLabel: 'Buscar',
              tabBarIcon: () => ({ sfSymbol: 'magnifyingglass' }),
              role: 'search',
            }}
          />
        </Tab.Navigator>
      </NavigationContainer>
    </TubasaProvider>
  );
}
