import type { NewsItem } from '@pf/domain';
import { FlashList } from '@shopify/flash-list';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNews } from '@/api/queries';
import { NewsCard } from '@/components/news/NewsCard';
import { Chip } from '@/components/ui/Chip';
import { DataBanner } from '@/components/ui/DataBanner';
import { MatchListSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { AdSlot } from '@/monetization/AdSlot';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Filter = 'all' | 'data' | 'external';
type Row = { type: 'news'; item: NewsItem } | { type: 'ad'; key: string };

/** Actualités : faits issus des données + titres de la presse (lien vers l'article d'origine). */
export default function NewsScreen() {
  const c = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const q = useNews();
  const [filter, setFilter] = useState<Filter>('all');
  const rows = useMemo<Row[]>(() => {
    const items = (q.data?.data ?? []).filter((i) => filter === 'all' || i.kind === filter);
    const out: Row[] = [];
    items.forEach((item, i) => {
      out.push({ type: 'news', item });
      if (i === 3) out.push({ type: 'ad', key: 'ad-news-1' });
    });
    return out;
  }, [q.data, filter]);

  const header = (
    <View
      style={{
        paddingTop: insets.top + space.md,
        paddingHorizontal: space.lg,
        gap: space.md,
        paddingBottom: space.md,
      }}
    >
      <Text variant="title">{t('news.title')}</Text>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Chip
          label={t('news.filterAll')}
          selected={filter === 'all'}
          onPress={() => setFilter('all')}
        />
        <Chip
          label={t('news.filterData')}
          selected={filter === 'data'}
          onPress={() => setFilter('data')}
        />
        <Chip
          label={t('news.filterPress')}
          selected={filter === 'external'}
          onPress={() => setFilter('external')}
        />
      </View>
      <DataBanner meta={q.data?.meta} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {q.isPending ? (
        <>
          {header}
          <MatchListSkeleton groups={3} />
        </>
      ) : q.isError && !q.data ? (
        <>
          {header}
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        </>
      ) : (
        <FlashList
          data={rows}
          keyExtractor={(r) => (r.type === 'news' ? r.item.id : r.key)}
          getItemType={(r) => (r.type === 'news' ? r.item.kind : 'ad')}
          ListHeaderComponent={header}
          ListEmptyComponent={<EmptyState icon="newspaper-outline" title={t('news.empty')} />}
          renderItem={({ item: r }) =>
            r.type === 'ad' ? (
              <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>
                <AdSlot placement="news_feed" />
              </View>
            ) : (
              <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>
                <NewsCard item={r.item} />
              </View>
            )
          }
          contentContainerStyle={{ paddingBottom: space.xxxl }}
          refreshControl={
            <RefreshControl
              refreshing={q.isRefetching}
              onRefresh={() => void q.refetch()}
              tintColor={c.accent}
            />
          }
        />
      )}
    </View>
  );
}
