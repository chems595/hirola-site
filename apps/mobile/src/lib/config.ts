import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * En développement (Expo Go), l'API tourne sur le même ordinateur que le serveur Expo :
 * on réutilise son adresse réseau, pour qu'un téléphone sur le même Wi-Fi la trouve sans réglage.
 */
function sameHostApi(): string | null {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !window.location?.hostname) return null;
    return `${window.location.protocol}//${window.location.hostname}:4000`;
  }
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:4000` : null;
}

const configured: unknown = Constants.expoConfig?.extra?.apiUrl;

/** URL publique de l'API (aucun secret embarqué dans l'application). */
export const API_URL: string = (
  process.env.EXPO_PUBLIC_API_URL ??
  (typeof configured === 'string' && configured ? configured : null) ??
  sameHostApi() ??
  'http://localhost:4000'
).replace(/\/$/, '');

export const WS_URL = `${API_URL.replace(/^http/, 'ws')}/v1/live`;
