import Constants from 'expo-constants';

/** URL publique de l'API (aucun secret embarqué dans l'application). */
export const API_URL: string = (
  process.env.EXPO_PUBLIC_API_URL ??
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  'http://localhost:4000'
).replace(/\/$/, '');

export const WS_URL = `${API_URL.replace(/^http/, 'ws')}/v1/live`;
