import { Ionicons } from '@expo/vector-icons';
import { involvesFavorite, localDateKey } from '@pf/domain';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDayMatches } from '@/api/queries';
import { MatchList } from '@/components/match/MatchList';
import { SectionTitle } from '@/components/ui/Card';
import { Crest } from '@/components/ui/Crest';
import { FavoriteButton } from '@/components/ui/FavoriteButton';
import { Press } from '@/components/ui/Pressable';
import { PremiumNudge } from '@/monetization/PremiumNudge';
import { EmptyState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useLocale, useNow } from '@/lib/useLocale';
import { useLiveTopic } from '@/realtime/LiveProvider';
import { favoriteSets, useFavorites, type FavoriteItem } from '@/state/favorites';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

function target(i: FavoriteItem) {
  if (i.kind === 'team') return { pathname: '/team/[id]' as const, params: { id: i.id } };
  if (i.kind === 'competition')
    return { pathname: '/competition/[id]' as const, params: { id: i.id } };
  if (i.kind === 'player') return { pathname: '/player/[id]' as const, params: { id: i.id } };
  return { pathname: '/match/[id]' as const, params: { id: i.id } };
}

function FavoriteSection({
  items,
  kind,
  title,
}: {
  items: FavoriteItem[];
  kind: FavoriteItem['kind'];
  title: string;
}) {
  const c = useTheme();
  const list = items.filter((i) => i.kind === kind);
  if (!list.length) return null;
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}>
        {list.map((i, idx) => (
          <View
            key={`${i.kind}${i.id}`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingRight: space.md,
              borderBottomWidth: idx === list.length - 1 ? 0 : 1,
              borderBottomColor: c.border,
            }}
          >
            <Press
              onPress={() => router.push(target(i))}
              accessibilityLabel={i.label}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                padding: space.md,
              }}
            >
              <Crest
                name={i.label}
                code={i.code}
                color={i.color}
                size={28}
                shape={i.kind === 'competition' ? 'round' : 'shield'}
              />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {i.label}
                </Text>
                {i.subtitle ? (
                  <Text variant="caption" tone="tertiary" numberOfLines={1}>
                    {i.subtitle}
                  </Text>
                ) : null}
              </View>
            </Press>
            <FavoriteButton item={i} size={20} />
          </View>
        ))}
      </View>
    </>
  );
}

/** Espace personnel : tableau de bord des favoris et de leurs matchs du jour. */
export default function FavoritesScreen() {
  const c = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { tz } = useLocale();
  const now = useNow(60_000);
  const items = useFavorites((s) => s.items);
  const fav = useMemo(() => favoriteSets(items), [items]);
  const q = useDayMatches(localDateKey(now, tz), tz);
  useLiveTopic('live');
  const today = useMemo(
    () =>
      (q.data?.data.matches ?? [])
        .filter((m) => involvesFavorite(m, fav))
        .sort((a, b) => a.kickoff.localeCompare(b.kickoff)),
    [q.data, fav],
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + space.md,
        paddingHorizontal: space.lg,
        paddingBottom: space.xxxl,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="title">{t('tabs.favorites')}</Text>
        <Press
          onPress={() => router.push('/settings')}
          accessibilityLabel={t('tabs.settings')}
          style={{ padding: space.sm }}
        >
          <Ionicons name="settings-outline" size={22} color={c.text} />
        </Press>
      </View>
      {!items.length ? (
        <EmptyState
          icon="star-outline"
          title={t('favorites.emptyTitle')}
          body={t('favorites.emptyBody')}
        />
      ) : (
        <>
          <PremiumNudge />
          <Press
            onPress={() => router.push('/transfers')}
            style={{
              marginTop: space.lg,
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              padding: space.md,
              borderRadius: radius.lg,
              backgroundColor: c.surface,
            }}
          >
            <Ionicons name="swap-horizontal" size={20} color={c.accent} />
            <Text variant="bodyStrong" style={{ flex: 1 }}>
              {t('transfers.entry')}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={c.textTertiary} />
          </Press>
          <SectionTitle>{t('favorites.todayForYou')}</SectionTitle>
          {today.length ? (
            <MatchList matches={today} showCompetition showDate={false} />
          ) : (
            <Text tone="secondary" style={{ paddingHorizontal: space.xs }}>
              {t('favorites.nothingToday')}
            </Text>
          )}
          <FavoriteSection items={items} kind="team" title={t('favorites.teams')} />
          <FavoriteSection items={items} kind="competition" title={t('favorites.competitions')} />
          <FavoriteSection items={items} kind="player" title={t('favorites.players')} />
          <FavoriteSection items={items} kind="match" title={t('favorites.matches')} />
        </>
      )}
    </ScrollView>
  );
}
