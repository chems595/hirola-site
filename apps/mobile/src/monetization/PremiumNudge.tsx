/**
 * Proposition Premium discrète : jamais au premier lancement, seulement après 7 jours d'usage et
 * 3 favoris, au plus une fois tous les 14 jours, toujours refusable (« Plus tard »).
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Press } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useFavorites } from '@/state/favorites';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { useIsPremium, useMonetizationConfig } from './config';
import { useEntitlements } from './entitlements';
import { shouldNudge } from './policy';

export function PremiumNudge() {
  const c = useTheme();
  const { t } = useTranslation();
  const enabled = useMonetizationConfig().data?.premium.enabled ?? false;
  const premium = useIsPremium();
  const favorites = useFavorites((s) => s.items.length);
  const installedAt = useEntitlements((s) => s.installedAt);
  const last = useSettings((s) => s.premiumNudgeAt);
  const setLast = useSettings((s) => s.setPremiumNudgeAt);
  if (
    !shouldNudge({ enabled, premium, favorites, installedAt, lastNudgeAt: last, now: new Date() })
  )
    return null;
  return (
    <View
      style={{
        marginTop: space.lg,
        backgroundColor: c.accentSoft,
        borderRadius: radius.lg,
        padding: space.lg,
        gap: space.sm,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Ionicons name="sparkles" size={18} color={c.accent} />
        <Text variant="bodyStrong" tone="accent">
          {t('premium.nudgeTitle')}
        </Text>
      </View>
      <Text tone="secondary">{t('premium.nudgeBody')}</Text>
      <View style={{ flexDirection: 'row', gap: space.lg, marginTop: space.xs }}>
        <Press
          onPress={() => {
            setLast(new Date().toISOString());
            router.push('/premium');
          }}
          highlight={false}
        >
          <Text variant="label" tone="accent">
            {t('premium.nudgeCta')}
          </Text>
        </Press>
        <Press onPress={() => setLast(new Date().toISOString())} highlight={false}>
          <Text variant="label" tone="secondary">
            {t('premium.later')}
          </Text>
        </Press>
      </View>
    </View>
  );
}
