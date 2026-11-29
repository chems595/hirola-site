/**
 * Pont notifications : demande d'autorisation UNIQUEMENT quand l'utilisateur active l'option,
 * synchronisation des abonnements (favoris) et ouverture du match au toucher d'une notification.
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useLocale } from '@/lib/useLocale';
import { useFavorites } from '@/state/favorites';
import { useSettings } from '@/state/settings';
import { ensureInstallation, syncPreferences } from './installation';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export type PermissionResult = 'granted' | 'denied' | 'unsupported';

export async function requestPushPermission(): Promise<PermissionResult> {
  if (Platform.OS === 'web' || !Device.isDevice) return 'unsupported';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('match-events', {
      name: 'Événements de match',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 120, 80, 120],
    });
  }
  const current = await Notifications.getPermissionsAsync();
  const final = current.granted ? current : await Notifications.requestPermissionsAsync();
  return final.granted ? 'granted' : 'denied';
}

export function NotificationsBridge() {
  const enabled = useSettings((s) => s.notificationsEnabled);
  const categories = useSettings((s) => s.categories);
  const quiet = useSettings((s) => s.quietHours);
  const items = useFavorites((s) => s.items);
  const { lang, tz } = useLocale();
  const registered = useRef(false);

  // Enregistrement + synchronisation des abonnements (débouncé).
  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;
    const timer = setTimeout(async () => {
      try {
        if (!registered.current) {
          const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
          const token = (
            await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)
          ).data;
          await ensureInstallation(token, lang, tz);
          registered.current = true;
        }
        await syncPreferences(
          items.map(({ kind, id }) => ({ kind, id })),
          categories,
          quiet,
        );
      } catch {
        // Réessayé au prochain changement ; l'échec n'empêche pas l'usage de l'application.
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [enabled, items, categories, quiet, lang, tz]);

  // Toucher une notification ouvre le match concerné (lien profond).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const matchId = r.notification.request.content.data?.matchId;
      if (typeof matchId === 'string')
        router.push({ pathname: '/match/[id]', params: { id: matchId } });
    });
    return () => sub.remove();
  }, []);

  return null;
}
