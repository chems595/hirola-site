/**
 * Enregistrement « installation » auprès du backend, uniquement si l'utilisateur active les
 * notifications (opt-in). Le secret d'installation est conservé dans le stockage sécurisé
 * (Keychain / Keystore). Aucun compte, aucune donnée d'identité.
 */
import type { FollowTarget, NotificationCategory, RegisterInstallationResponse } from '@pf/domain';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { api } from '@/api/client';

const KEY = 'pf.installation.v1';

interface Stored {
  id: string;
  secret: string;
}

async function load(): Promise<Stored | null> {
  if (Platform.OS === 'web') return null;
  const raw = await SecureStore.getItemAsync(KEY);
  return raw ? (JSON.parse(raw) as Stored) : null;
}

export async function ensureInstallation(
  pushToken: string,
  locale: string,
  timeZone: string,
): Promise<Stored> {
  const existing = await load();
  if (existing) {
    await api
      .raw(`/v1/installations/${existing.id}`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${existing.secret}` },
        body: JSON.stringify({ pushToken, locale, timeZone }),
      })
      .catch(async (e) => {
        // Installation supprimée côté serveur : on en recrée une.
        if ((e as { status?: number }).status === 401) await SecureStore.deleteItemAsync(KEY);
        else throw e;
      });
    const still = await load();
    if (still) return still;
  }
  const res = await api.raw<RegisterInstallationResponse>('/v1/installations', {
    method: 'POST',
    body: JSON.stringify({
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      locale,
      timeZone,
      pushToken,
    }),
  });
  const stored = { id: res.installationId, secret: res.installationSecret };
  await SecureStore.setItemAsync(KEY, JSON.stringify(stored));
  return stored;
}

export async function syncPreferences(
  follows: FollowTarget[],
  categories: NotificationCategory[],
  quietHours: { start: string; end: string } | null,
): Promise<void> {
  const inst = await load();
  if (!inst) return;
  await api.raw(`/v1/installations/${inst.id}/preferences`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${inst.secret}` },
    body: JSON.stringify({ follows: follows.slice(0, 500), categories, quietHours }),
  });
}

/** Droit à l'effacement : supprime toutes les données serveur de cet appareil. */
export async function deleteServerData(): Promise<boolean> {
  const inst = await load();
  if (!inst) return false;
  await api
    .raw(`/v1/installations/${inst.id}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${inst.secret}` },
    })
    .catch((e) => {
      if ((e as { status?: number }).status !== 401) throw e;
    });
  await SecureStore.deleteItemAsync(KEY);
  return true;
}
