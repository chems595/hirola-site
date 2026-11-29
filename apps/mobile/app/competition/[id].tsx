import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useCompetition } from '@/api/queries';
import { MatchList } from '@/components/match/MatchList';
import { StandingsTable } from '@/components/match/StandingsTable';
import { Card, SectionTitle } from '@/components/ui/Card';
import { Crest } from '@/components/ui/Crest';
import { DataBanner } from '@/components/ui/DataBanner';
import { FavoriteButton } from '@/components/ui/FavoriteButton';
import { kitFor, PlayerFigure } from '@/components/ui/PlayerFigure';
import { Press } from '@/components/ui/Pressable';
import { AdSlot } from '@/monetization/AdSlot';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { MatchListSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Tab = 'standings' | 'matches' | 'scorers';

export default function CompetitionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const { t } = useTranslation();
  const q = useCompetition(id);
  const d = q.data?.data;
  const [tab, setTab] = useState<Tab | null>(null);
  const hasStandings = !!d?.standings?.groups.length;
  const current: Tab = tab ?? (hasStandings ? 'standings' : 'matches');
  const tabs = [
    ...(hasStandings ? [{ key: 'standings' as const, label: t('competition.tabStandings') }] : []),
    { key: 'matches' as const, label: t('competition.tabMatches') },
    ...(d?.topScorers?.length
      ? [{ key: 'scorers' as const, label: t('competition.tabScorers') }]
      : []),
  ];
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader
        right={
          d ? (
            <FavoriteButton
              item={{
                kind: 'competition',
                id: d.competition.id,
                label: d.competition.name,
                subtitle: d.competition.country.name,
              }}
            />
          ) : null
        }
      />
      {q.isPending ? (
        <MatchListSkeleton groups={2} />
      ) : q.isError && !d ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : d ? (
        <ScrollView stickyHeaderIndices={[2]} contentContainerStyle={{ paddingBottom: space.xxxl }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              paddingHorizontal: space.lg,
              paddingBottom: space.lg,
            }}
          >
            <Crest
              name={d.competition.name}
              logoUrl={d.competition.logoUrl}
              code={d.competition.shortName?.slice(0, 3)}
              size={56}
              shape="round"
            />
            <View style={{ flex: 1 }}>
              <Text variant="micro" tone="tertiary" style={{ textTransform: 'uppercase' }}>
                {d.competition.country.name}
              </Text>
              <Text variant="title">{d.competition.name}</Text>
              {d.competition.currentSeason ? (
                <Text variant="caption" tone="secondary">
                  {t('competition.season', { season: d.competition.currentSeason.label })}
                </Text>
              ) : null}
            </View>
          </View>
          <DataBanner meta={q.data?.meta} />
          <View style={{ backgroundColor: c.bg }}>
            <SegmentedTabs items={tabs} value={current} onChange={setTab} />
          </View>
          <Animated.View
            key={current}
            entering={FadeIn.duration(200)}
            style={{ padding: space.lg }}
          >
            {current === 'standings' && d.standings ? (
              <Card>
                {d.standings.groups.map((g, i) => (
                  <StandingsTable key={i} group={g} />
                ))}
              </Card>
            ) : null}
            {current === 'matches' ? (
              <>
                {d.upcoming.length ? (
                  <>
                    <SectionTitle>{t('competition.upcoming')}</SectionTitle>
                    <MatchList matches={d.upcoming} />
                  </>
                ) : null}
                {d.recent.length ? (
                  <>
                    <SectionTitle>{t('competition.recent')}</SectionTitle>
                    <MatchList matches={d.recent} />
                  </>
                ) : null}
                {!d.upcoming.length && !d.recent.length ? (
                  <EmptyState title={t('home.noMatchesTitle')} />
                ) : null}
              </>
            ) : null}
            {current === 'scorers' ? (
              d.topScorers?.length ? (
                <View
                  style={{
                    backgroundColor: c.surface,
                    borderRadius: radius.lg,
                    overflow: 'hidden',
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      padding: space.md,
                      borderBottomWidth: 1,
                      borderBottomColor: c.border,
                    }}
                  >
                    <Text variant="micro" tone="tertiary" style={{ flex: 1 }}>
                      #
                    </Text>
                    <Text
                      variant="micro"
                      tone="tertiary"
                      style={{ width: 44, textAlign: 'center' }}
                    >
                      {t('competition.goals')}
                    </Text>
                    <Text
                      variant="micro"
                      tone="tertiary"
                      style={{ width: 44, textAlign: 'center' }}
                    >
                      {t('competition.assists')}
                    </Text>
                  </View>
                  {d.topScorers.map((r) => (
                    <Press
                      key={r.player.id}
                      onPress={() =>
                        router.push({ pathname: '/player/[id]', params: { id: r.player.id } })
                      }
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        padding: space.md,
                        gap: space.md,
                        borderBottomWidth: 1,
                        borderBottomColor: c.border,
                      }}
                    >
                      <Text variant="label" tone="tertiary" tabular style={{ width: 20 }}>
                        {r.rank}
                      </Text>
                      <PlayerFigure
                        kit={kitFor(r.team)}
                        size={30}
                        hideNumber
                        illustration={r.player.illustration ?? null}
                        photoUrl={r.player.photoUrl}
                      />
                      <View style={{ flex: 1 }}>
                        <Text variant="bodyStrong" numberOfLines={1}>
                          {r.player.name}
                        </Text>
                        <Text variant="caption" tone="tertiary" numberOfLines={1}>
                          {r.team.name}
                        </Text>
                      </View>
                      <Text variant="heading" tabular style={{ width: 44, textAlign: 'center' }}>
                        {r.goals}
                      </Text>
                      <Text tone="secondary" tabular style={{ width: 44, textAlign: 'center' }}>
                        {r.assists ?? '—'}
                      </Text>
                    </Press>
                  ))}
                </View>
              ) : (
                <EmptyState title={t('competition.noScorers')} />
              )
            ) : null}
            <View style={{ marginTop: space.lg }}>
              <AdSlot placement="competition_page" />
            </View>
          </Animated.View>
        </ScrollView>
      ) : null}
    </View>
  );
}
