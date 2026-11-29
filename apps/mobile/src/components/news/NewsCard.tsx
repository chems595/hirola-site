import type { NewsItem } from '@pf/domain';
import type { TFunction } from 'i18next';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';
import { formatDate, formatTimeAgo } from '@/lib/format';
import { useLocale } from '@/lib/useLocale';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BallIcon } from '../icons/SportIcons';
import { Press } from '../ui/Pressable';
import { Text } from '../ui/Text';

const ICONS: Record<NonNullable<NewsItem['template']>, keyof typeof Ionicons.glyphMap> = {
  match_result: 'trophy-outline',
  draw: 'git-compare-outline',
  comeback: 'trending-up-outline',
  late_winner: 'timer-outline',
  big_win: 'flame-outline',
};

/** Regroupe les buteurs (« Talovic ×2 ») sans rien ajouter aux données. */
function scorerList(names: string[]): string {
  const counts = new Map<string, number>();
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1);
  return [...counts.entries()].map(([n, c]) => (c > 1 ? `${n} ×${c}` : n)).join(', ');
}

export function dataNewsSentence(item: NewsItem, t: TFunction): string {
  const p = item.params ?? {};
  const score = `${p.homeScore ?? '–'}-${p.awayScore ?? '–'}`;
  const loser = p.winner === p.home ? p.away : p.home;
  return String(t(`news.t_${item.template ?? 'match_result'}`, { ...p, score, loser }));
}

export const NewsCard = memo(function NewsCard({ item }: { item: NewsItem }) {
  const c = useTheme();
  const { t } = useTranslation();
  const { locale, tz } = useLocale();
  if (item.kind === 'data') {
    const p = item.params ?? {};
    return (
      <Press
        onPress={() =>
          p.matchId && router.push({ pathname: '/match/[id]', params: { id: p.matchId } })
        }
        accessibilityLabel={dataNewsSentence(item, t)}
        style={{
          backgroundColor: c.surface,
          borderRadius: radius.lg,
          padding: space.lg,
          gap: space.sm,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <View
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: c.accentSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name={ICONS[item.template ?? 'match_result']} size={16} color={c.accent} />
          </View>
          <Text
            variant="micro"
            tone="tertiary"
            style={{ flex: 1, textTransform: 'uppercase' }}
            numberOfLines={1}
          >
            {p.competition} ·{' '}
            {formatDate(item.publishedAt, tz, locale, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })}
          </Text>
        </View>
        <Text variant="heading">{dataNewsSentence(item, t)}</Text>
        {p.scorers?.length ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <BallIcon size={14} color={c.textSecondary} />
            <Text variant="caption" tone="secondary" style={{ flex: 1 }}>
              {t('news.scorers', { list: scorerList(p.scorers) })}
            </Text>
          </View>
        ) : null}
        <Text variant="micro" tone="tertiary">
          {t('news.auto')}
        </Text>
      </Press>
    );
  }
  return (
    <Press
      onPress={() => item.url && void Linking.openURL(item.url)}
      accessibilityRole="link"
      accessibilityLabel={`${item.title ?? ''} — ${t('news.readOn', { source: item.source.name })}`}
      style={{
        backgroundColor: c.surface,
        borderRadius: radius.lg,
        padding: space.lg,
        gap: space.sm,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View
          style={{
            backgroundColor: c.surfaceHigh,
            borderRadius: radius.pill,
            paddingHorizontal: space.sm,
            paddingVertical: 2,
          }}
        >
          <Text variant="micro" tone="secondary">
            {item.source.name}
          </Text>
        </View>
        <Text variant="caption" tone="tertiary" style={{ flex: 1 }}>
          {item.publishedAt > '1971' ? formatTimeAgo(item.publishedAt, locale) : ''}
          {item.language ? ` · ${item.language.toUpperCase()}` : ''}
        </Text>
        <Ionicons name="open-outline" size={16} color={c.textTertiary} />
      </View>
      <Text variant="heading">{item.title}</Text>
      {item.summary ? (
        <Text tone="secondary" numberOfLines={3}>
          {item.summary}
        </Text>
      ) : null}
      <Text variant="label" tone="accent">
        {t('news.readOn', { source: item.source.name })}
      </Text>
    </Press>
  );
});
