// Lo que se cuenta al usuario tras instalar una actualización por aire. Se lee en voz alta,
// así que con tildes y frases completas. Reescribirlo en CADA eas update: el --message de
// eas update no llega al teléfono, y si esto no se toca la app anuncia novedades viejas.
// Vacío = no se avisa (p. ej. la build recién estrenada, sin nada publicado encima).
export const NOVEDADES: readonly string[] = [
  'Al recorrer las paradas de una línea, VoiceOver dice también el número de cada parada.',
];
