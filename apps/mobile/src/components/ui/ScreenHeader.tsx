import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Press } from './Pressable';
import { Text } from './Text';

export function ScreenHeader({
  title,
  subtitle,
  right,
  transparent,
}: {
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  transparent?: boolean;
}) {
  const c = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top + space.xs,
        paddingBottom: space.sm,
        paddingHorizontal: space.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
        backgroundColor: transparent ? 'transparent' : c.bg,
      }}
    >
      <Press
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        accessibilityLabel={t('common.back')}
        style={{ padding: space.sm, borderRadius: 20 }}
      >
        <Ionicons
          name={I18nManager.isRTL ? 'chevron-forward' : 'chevron-back'}
          size={24}
          color={c.text}
        />
      </Press>
      <View style={{ flex: 1 }}>
        {subtitle ? (
          <Text
            variant="micro"
            tone="tertiary"
            numberOfLines={1}
            style={{ textTransform: 'uppercase' }}
          >
            {subtitle}
          </Text>
        ) : null}
        {title ? (
          <Text variant="heading" numberOfLines={1}>
            {title}
          </Text>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>{right}</View>
    </View>
  );
}
