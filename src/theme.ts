// Paleta única de la app (verde autobús sobre fondo oscuro). Centralizada para que
// pantallas y componentes compartan los mismos colores y sea fácil ajustar el tema.
export const theme = {
  bg: '#0e1a15',
  card: '#14261d',
  cardAlt: '#0b1712',
  border: '#274b39',
  primary: '#4ecb86',
  primaryDark: '#1b6e45',
  text: '#eaf6ef',
  textStrong: '#f4fbf7',
  textMuted: '#a9c6b6',
  danger: '#7a2a38',
  dangerText: '#ffe8ed',
};

// Normaliza un color hex de la API ("2D8659" o "#2D8659") a "#RRGGBB".
export function hexColor(value: string | undefined, fallback: string): string {
  if (!value) {
    return fallback;
  }
  const clean = value.trim().replace(/^#/, '');
  return /^[0-9a-fA-F]{6}$/.test(clean) ? `#${clean}` : fallback;
}
