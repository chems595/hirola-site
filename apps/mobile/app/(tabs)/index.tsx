/**
 * Écran d'accueil : matchs du jour groupés par compétition, navigation par date, filtres.
 * Conçu pour rester fluide avec plusieurs centaines de rencontres (FlashList + regroupement
 * mémoïsé + lignes mémoïsées + mises à jour temps réel ciblées).
 */
import {
  countByCategory,
  filterMatches,
  groupByCompetition,
  localDateKey,
  type Match,
  type MatchStatusCategory,
} from '@pf/domain';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDayMatches } from '@/api/queries';
import { BrandMark } from '@/components/icons/SportIcons';
import { CompetitionHeader } from '@/components/match/CompetitionHeader';
import { DateStrip } from '@/components/match/DateStrip';
import { MatchRow } from '@/components/match/MatchRow';
import { Chip } from '@/components/ui/Chip';
import { DataBanner } from '@/components/ui/DataBanner';
import { LiveDot } from '@/components/ui/LiveDot';
import { Press } from '@/components/ui/Pressable';
import { MatchListSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { formatLongDay, relativeDay } from '@/lib/format';
import { AdSlot } from '@/monetization/AdSlot';
import { useMonetizationConfig } from '@/monetization/config';
import { homeFeedAdSlots } from '@/monetization/policy';
import { useLocale, useNow } from '@/lib/useLocale';
import { useLiveTopic } from '@/realtime/LiveProvider';
import { favoriteSets, useFavorites } from '@/state/favorites';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Filter = 'all' | MatchStatusCategory | 'favorites';
type Row =
  | { type: 'ad'; key: string }
  | {
      type: 'header';
      key: string;
      group: ReturnType<typeof groupByCompetition>[number];
      collapsed: boolean;
    }
  | { type: 'match'; key: string; match: Match; last: boolean }
  | { type: 'gap'; key: string };

export default function HomeScreen() {
  const c = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { locale, tz } = useLocale();
  const now = useNow();
  const today = localDateKey(now, tz);
  const [date, setDate] = useState(today);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const compact = useSettings((s) => s.compact);
  const favItems = useFavorites((s) => s.items);
  const fav = useMemo(() => favoriteSets(favItems), [favItems]);

  const q = useDayMatches(date, tz);
  useLiveTopic('live');
  const all = useMemo(() => q.data?.data.matches ?? [], [q.data]);
  const counts = useMemo(() => countByCategory(all), [all]);

  const groups = useMemo(() => {
    const filtered = filterMatches(
      all,
      {
        status: filter === 'favorites' ? 'all' : filter,
        favoritesOnly: filter === 'favorites',
        query,
      },
      fav,
    );
    return groupByCompetition(filtered, fav);
  }, [all, filter, query, fav]);

  const adCfg = useMonetizationConfig().data?.ads.homeFeed;
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    // Annonces : jamais avant les premiers groupes (favoris et direct en tête), plafonnées.
    const adAfter = new Set(adCfg ? homeFeedAdSlots(groups.length, adCfg) : []);
    for (const [gi, g] of groups.entries()) {
      // Les recherches et filtres stricts déplient tout ; sinon on respecte le choix de l'utilisateur.
      const isCollapsed = !query && (collapsed[g.competition.id] ?? false);
      out.push({ type: 'header', key: `h:${g.competition.id}`, group: g, collapsed: isCollapsed });
      if (!isCollapsed)
        g.matches.forEach((m, i) =>
          out.push({ type: 'match', key: m.id, match: m, last: i === g.matches.length - 1 }),
        );
      out.push({ type: 'gap', key: `g:${g.competition.id}` });
      if (adAfter.has(gi + 1)) out.push({ type: 'ad', key: `ad:${gi}` });
    }
    return out;
  }, [groups, collapsed, query, adCfg]);

  const toggle = useCallback((id: string) => setCollapsed((s) => ({ ...s, [id]: !s[id] })), []);

  const rel = relativeDay(date, tz, now);
  const dayTitle = rel ? t(`common.${rel}`) : formatLongDay(date, locale);

  const renderItem = useCallback(
    ({ item }: { item: Row }) => {
      if (item.type === 'gap') return <View style={{ height: space.md }} />;
      if (item.type === 'ad')
        return (
          <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>
            <AdSlot placement="home_feed" />
          </View>
        );
      if (item.type === 'header')
        return (
          <View style={{ paddingHorizontal: space.lg }}>
            <CompetitionHeader
              competition={item.group.competition}
              liveCount={item.group.liveCount}
              total={item.group.matches.length}
              collapsed={item.collapsed}
              onToggle={() => toggle(item.group.competition.id)}
            />
          </View>
        );
      return (
        <View style={{ paddingHorizontal: space.lg }}>
          <View
            style={{
              backgroundColor: c.surface,
              borderBottomLeftRadius: item.last ? radius.lg : 0,
              borderBottomRightRadius: item.last ? radius.lg : 0,
              borderBottomWidth: item.last ? 0 : 1,
              borderBottomColor: c.border,
              overflow: 'hidden',
            }}
          >
            <MatchRow match={item.match} tz={tz} locale={locale} now={now} compact={compact} />
          </View>
        </View>
      );
    },
    [c, tz, locale, now, compact, toggle],
  );

  const chips: { key: Filter; label: string; count?: number; live?: boolean }[] = [
    { key: 'all', label: t('home.filterAll'), count: counts.all },
    { key: 'live', label: t('home.filterLive'), count: counts.live, live: true },
    { key: 'upcoming', label: t('home.filterUpcoming'), count: counts.upcoming },
    { key: 'finished', label: t('home.filterFinished'), count: counts.finished },
    { key: 'favorites', label: t('home.favoritesOnly') },
  ];

  const header = (
    <View style={{ paddingTop: insets.top + space.sm, backgroundColor: c.bg }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: space.lg,
          gap: space.md,
        }}
      >
        <BrandMark
          size={30}
          color={c.scheme === 'dark' ? c.surfaceHigh : c.text}
          accent={c.accentFill}
        />
        <View style={{ flex: 1 }}>
          <Text variant="micro" tone="tertiary" style={{ textTransform: 'uppercase' }}>
            {t('app.name')}
          </Text>
          <Text
            variant="title"
            numberOfLines={1}
            style={{ textTransform: rel ? 'none' : 'capitalize' }}
          >
            {dayTitle}
          </Text>
        </View>
        {counts.live > 0 ? (
          <Press
            onPress={() => setFilter(filter === 'live' ? 'all' : 'live')}
            highlight={false}
            accessibilityLabel={t('home.liveCount', { count: counts.live })}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 2,
              backgroundColor: c.liveSoft,
              paddingHorizontal: space.sm,
              paddingVertical: 4,
              borderRadius: radius.pill,
            }}
          >
            <LiveDot size={6} />
            {/* Compact (point + nombre) pour laisser la place au titre sur petit écran. */}
            <Text variant="label" tone="live">
              {counts.live}
            </Text>
          </Press>
        ) : null}
        <Press
          onPress={() => router.push('/settings')}
          accessibilityLabel={t('tabs.settings')}
          style={{ padding: space.sm, borderRadius: radius.md }}
        >
          <Ionicons name="settings-outline" size={20} color={c.text} />
        </Press>
        <Press
          onPress={() => {
            setSearchOpen((v) => !v);
            if (searchOpen) setQuery('');
          }}
          accessibilityLabel={t('home.filterPlaceholder')}
          style={{ padding: space.sm, borderRadius: radius.md }}
        >
          <Ionicons name={searchOpen ? 'close' : 'filter'} size={20} color={c.text} />
        </Press>
      </View>
      <DateStrip value={date} today={today} tz={tz} locale={locale} onChange={setDate} />
      {searchOpen ? (
        <View
          style={{
            marginHorizontal: space.lg,
            marginBottom: space.sm,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            backgroundColor: c.surface,
            borderRadius: radius.md,
            paddingHorizontal: space.md,
            borderWidth: 1,
            borderColor: c.border,
          }}
        >
          <Ionicons name="search" size={16} color={c.textTertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            autoFocus
            placeholder={t('home.filterPlaceholder')}
            placeholderTextColor={c.textTertiary}
            style={{ flex: 1, color: c.text, paddingVertical: 10, fontSize: 15 }}
            accessibilityLabel={t('home.filterPlaceholder')}
          />
        </View>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          gap: space.sm,
          paddingHorizontal: space.lg,
          paddingBottom: space.md,
          flexWrap: 'wrap',
        }}
      >
        {chips.map((ch) => (
          <Chip
            key={ch.key}
            label={ch.label}
            count={ch.count ?? null}
            selected={filter === ch.key}
            onPress={() => setFilter(ch.key)}
            left={ch.live && counts.live > 0 ? <LiveDot size={5} /> : undefined}
          />
        ))}
      </View>
      <DataBanner meta={q.data?.meta} />
    </View>
  );

  let body: React.ReactNode;
  if (q.isPending) body = <MatchListSkeleton />;
  else if (q.isError && !q.data)
    body = <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  else if (!all.length)
    body = (
      <EmptyState
        title={t('home.noMatchesTitle')}
        body={t('home.noMatchesBody')}
        action={
          date !== today ? { label: t('common.today'), onPress: () => setDate(today) } : undefined
        }
      />
    );
  else if (!groups.length)
    body = (
      <EmptyState
        icon="funnel-outline"
        title={t('home.noFilterResultTitle')}
        body={t('home.noFilterResultBody')}
        action={{
          label: t('home.filterAll'),
          onPress: () => {
            setFilter('all');
            setQuery('');
          },
        }}
      />
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {body !== undefined ? (
        <>
          {header}
          {body}
        </>
      ) : (
        <FlashList
          data={rows}
          keyExtractor={(r) => r.key}
          getItemType={(r) => r.type}
          renderItem={renderItem}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingBottom: space.xxxl }}
          refreshControl={
            <RefreshControl
              refreshing={q.isRefetching}
              onRefresh={() => void q.refetch()}
              tintColor={c.accent}
            />
          }
          extraData={now}
        />
      )}
    </View>
  );
}
