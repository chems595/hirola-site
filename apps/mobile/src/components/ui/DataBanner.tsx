/**
 * Bandeau d'état des données : démo, hors-ligne, fournisseur en panne, données en retard.
 * Règle produit : ne jamais présenter silencieusement une donnée douteuse comme fiable.
 */
import { Ionicons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';
import type { ResponseMeta } from '@pf/domain';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';
import { setOfflineHint } from '@/api/client';
import { useLiveStatus } from '@/realtime/LiveProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Text } from './Text';

export function useIsOffline(): boolean {
  const [offline, setOffline] = useState(false);
  useEffect(
    () =>
      NetInfo.addEventListener((s) => {
        const off = s.isConnected === false;
        setOffline(off);
        setOfflineHint(off);
      }),
    [],
  );
  return offline;
}

export function DataBanner({
  meta,
  showDemo = true,
}: {
  meta?: ResponseMeta | null;
  showDemo?: boolean;
}) {
  const { t } = useTranslation();
  const c = useTheme();
  const offline = useIsOffline();
  const liveProvider = useLiveStatus((s) => s.providerHealthy);
  const connection = useLiveStatus((s) => s.connection);

  const items: {
    key: string;
    icon: keyof typeof Ionicons.glyphMap;
    text: string;
    tone: 'demo' | 'warning' | 'danger' | 'info';
  }[] = [];
  if (offline)
    items.push({
      key: 'offline',
      icon: 'cloud-offline-outline',
      text: t('banner.offline'),
      tone: 'danger',
    });
  else {
    const providerDown = liveProvider === false || meta?.providerHealthy === false;
    if (providerDown)
      items.push({
        key: 'provider',
        icon: 'warning-outline',
        text: t('banner.providerDown'),
        tone: 'warning',
      });
    else if (meta?.freshness === 'stale')
      items.push({ key: 'stale', icon: 'time-outline', text: t('banner.stale'), tone: 'warning' });
    else if (meta?.freshness === 'delayed')
      items.push({ key: 'delayed', icon: 'time-outline', text: t('banner.delayed'), tone: 'info' });
    if (connection === 'reconnecting')
      items.push({
        key: 'reco',
        icon: 'sync-outline',
        text: t('banner.reconnecting'),
        tone: 'info',
      });
  }
  if (showDemo && meta?.environment === 'demo')
    items.push({ key: 'demo', icon: 'flask-outline', text: t('banner.demo'), tone: 'demo' });
  if (!items.length) return null;

  const colors = {
    demo: { bg: c.accentSoft, fg: c.accent },
    warning: { bg: c.warningSoft, fg: c.warning },
    danger: { bg: c.dangerSoft, fg: c.danger },
    info: { bg: c.surfaceHigh, fg: c.textSecondary },
  };
  return (
    <View style={{ gap: space.xs, paddingHorizontal: space.lg, paddingBottom: space.xs }}>
      {items.map((i) => (
        <Animated.View
          key={i.key}
          entering={FadeInDown.duration(220)}
          exiting={FadeOutUp.duration(160)}
          accessibilityRole="alert"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            backgroundColor: colors[i.tone].bg,
            borderRadius: radius.md,
            paddingHorizontal: space.md,
            paddingVertical: 7,
          }}
        >
          <Ionicons name={i.icon} size={14} color={colors[i.tone].fg} />
          <Text variant="caption" style={{ color: colors[i.tone].fg, flex: 1 }}>
            {i.text}
          </Text>
        </Animated.View>
      ))}
    </View>
  );
}
