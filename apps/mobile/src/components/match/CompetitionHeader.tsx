import type { CompetitionRef } from '@pf/domain';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Crest } from '../ui/Crest';
import { FavoriteButton } from '../ui/FavoriteButton';
import { Press } from '../ui/Pressable';
import { Text } from '../ui/Text';

interface Props {
  competition: CompetitionRef;
  liveCount: number;
  total: number;
  collapsed: boolean;
  onToggle: () => void;
}

export const CompetitionHeader = memo(function CompetitionHeader({
  competition: comp,
  liveCount,
  total,
  collapsed,
  onToggle,
}: Props) {
  const c = useTheme();
  const { t } = useTranslation();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: space.md,
        paddingRight: space.xs,
        paddingVertical: 10,
        gap: space.sm,
        backgroundColor: c.surface,
        borderTopLeftRadius: radius.lg,
        borderTopRightRadius: radius.lg,
        borderBottomLeftRadius: collapsed ? radius.lg : 0,
        borderBottomRightRadius: collapsed ? radius.lg : 0,
        borderBottomWidth: collapsed ? 0 : 1,
        borderBottomColor: c.border,
      }}
    >
      <Press
        highlight={false}
        onPress={() => router.push({ pathname: '/competition/[id]', params: { id: comp.id } })}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm }}
        accessibilityLabel={comp.name}
      >
        <Crest
          name={comp.name}
          logoUrl={comp.logoUrl}
          code={comp.shortName?.slice(0, 3) ?? null}
          size={24}
          shape="round"
          color={null}
        />
        <View style={{ flex: 1 }}>
          <Text
            variant="micro"
            tone="tertiary"
            numberOfLines={1}
            style={{ textTransform: 'uppercase' }}
          >
            {comp.country.name}
            {comp.gender === 'women' ? ` · ${t('competition.women')}` : ''}
          </Text>
          <Text variant="bodyStrong" numberOfLines={1}>
            {comp.name}
          </Text>
        </View>
      </Press>
      {liveCount > 0 ? (
        <View
          style={{
            backgroundColor: c.liveSoft,
            borderRadius: radius.pill,
            paddingHorizontal: 8,
            paddingVertical: 2,
          }}
        >
          <Text variant="micro" tone="live">
            {t('home.liveCount', { count: liveCount })}
          </Text>
        </View>
      ) : collapsed ? (
        <Text variant="caption" tone="tertiary">
          {total}
        </Text>
      ) : null}
      <FavoriteButton
        item={{ kind: 'competition', id: comp.id, label: comp.name, subtitle: comp.country.name }}
        size={18}
      />
      <Press
        highlight={false}
        onPress={onToggle}
        hitSlop={8}
        accessibilityLabel={collapsed ? t('home.expand') : t('home.collapse')}
        style={{ padding: 4 }}
      >
        <Ionicons
          name={collapsed ? 'chevron-down' : 'chevron-up'}
          size={18}
          color={c.textTertiary}
        />
      </Press>
    </View>
  );
});
