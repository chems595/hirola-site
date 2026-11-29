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
import { EmptyState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useLocale, useNow } from '@/lib/useLocale';
import { useLiveTopic } from '@/realtime/LiveProvider';
import { favoriteSets, useFavorites, type FavoriteItem } from '@/state/favorites';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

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
  const today = useMemo(() => (q.data?.data.matches ?? []).filter((m) => involvesFavorite(m, fav)).sort((a, b) => a.kickoff.localeCompare(b.kickoff)), [q.data, fav]);

  const group = (kind: FavoriteItem['kind']) => items.filter((i) => i.kind === kind);
  const target = (i: FavoriteItem) =>
    i.kind === 'team' ? { pathname: '/team/[id]' as const, params: { id: i.id } } : i.kind === 'competition' ? { pathname: '/competition/[id]' as const, params: { id: i.id } } : i.kind === 'player' ? { pathname: '/player/[id]' as const, params: { id: i.id } } : { pathname: '/match/[id]' as const, params: { id: i.id } };

  const Section = ({ kind, title }: { kind: FavoriteItem['kind']; title: string }) => {
    const list = group(kind);
    if (!list.length) return null;
    return (
      <>
        <SectionTitle>{title}</SectionTitle>
        <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}>
          {list.map((i, idx) => (
            <Press key={`${i.kind}${i.id}`} onPress={() => router.push(target(i))} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderBottomWidth: idx === list.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
              <Crest name={i.label} code={i.code} color={i.color} size={28} shape={i.kind === 'competition' ? 'round' : 'shield'} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>{i.label}</Text>
                {i.subtitle ? <Text variant="caption" tone="tertiary" numberOfLines={1}>{i.subtitle}</Text> : null}
              </View>
              <FavoriteButton item={i} size={20} />
            </Press>
          ))}
        </View>
      </>
    );
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top + space.md, paddingHorizontal: space.lg, paddingBottom: space.xxxl }}>
      <Text variant="title">{t('tabs.favorites')}</Text>
      {!items.length ? (
        <EmptyState icon="star-outline" title={t('favorites.emptyTitle')} body={t('favorites.emptyBody')} />
      ) : (
        <>
          <SectionTitle>{t('favorites.todayForYou')}</SectionTitle>
          {today.length ? <MatchList matches={today} showCompetition showDate={false} /> : <Text tone="secondary" style={{ paddingHorizontal: space.xs }}>{t('favorites.nothingToday')}</Text>}
          <Section kind="team" title={t('favorites.teams')} />
          <Section kind="competition" title={t('favorites.competitions')} />
          <Section kind="player" title={t('favorites.players')} />
          <Section kind="match" title={t('favorites.matches')} />
        </>
      )}
    </ScrollView>
  );
}
