/**
 * Emplacement publicitaire. Affiche une annonce AdMob (build natif) clairement marquée « Annonce »,
 * avec un lien pour la retirer (Premium). En démonstration (Web, Expo Go), un cadre de TEST
 * explicitement libellé montre l'emplacement sans appeler de régie. En données réelles sans SDK
 * disponible (ex. Web), rien n'est affiché.
 */
import type { AdPlacement } from '@pf/domain';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Press } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { bannerUnitId } from './ads';
import { useAdContext, useDataEnvironment, useMonetizationConfig } from './config';
import { loadAdsModule } from './native';
import { isPlacementAllowed } from './policy';

export function AdSlot({
  placement,
  liveMatchOnScreen = false,
}: {
  placement: AdPlacement;
  liveMatchOnScreen?: boolean;
}) {
  const c = useTheme();
  const { t } = useTranslation();
  const ctx = useAdContext({ liveMatchOnScreen });
  const env = useDataEnvironment();
  const premiumOn = useMonetizationConfig().data?.premium.enabled ?? false;
  const [failed, setFailed] = useState(false);
  if (!isPlacementAllowed(placement, ctx) || failed) return null;

  const ads = ctx.canRequestAds ? loadAdsModule() : null;
  const unitId = ads ? bannerUnitId() : null;
  let content: React.ReactNode = null;
  if (ads && unitId) {
    const { BannerAd, BannerAdSize } = ads;
    content = (
      <BannerAd
        unitId={unitId}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        onAdFailedToLoad={() => setFailed(true)}
      />
    );
  } else if (env === 'demo') {
    content = (
      <View
        style={{
          height: 60,
          borderRadius: radius.md,
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: c.borderStrong,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text variant="caption" tone="tertiary">
          {t('ads.testSlot', { placement })}
        </Text>
      </View>
    );
  }
  if (!content) return null;

  return (
    <View
      accessibilityLabel={t('ads.label')}
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.lg,
        padding: space.sm,
        gap: space.xs,
        minHeight: 84,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: space.xs,
        }}
      >
        <Text variant="micro" tone="tertiary" style={{ textTransform: 'uppercase' }}>
          {t('ads.label')}
        </Text>
        {premiumOn ? (
          <Press highlight={false} onPress={() => router.push('/premium')} hitSlop={8}>
            <Text variant="micro" tone="accent">
              {t('ads.remove')}
            </Text>
          </Press>
        ) : null}
      </View>
      <View style={{ alignItems: 'center' }}>{content}</View>
    </View>
  );
}
