import type { Player } from '@pf/domain';
import { ageAt } from '@pf/domain';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTeam } from '@/api/queries';
import { MatchList } from '@/components/match/MatchList';
import { Card, InfoRow, SectionTitle } from '@/components/ui/Card';
import { Crest } from '@/components/ui/Crest';
import { DataBanner } from '@/components/ui/DataBanner';
import { FavoriteButton } from '@/components/ui/FavoriteButton';
import { goalkeeperKit, kitFor, PlayerFigure } from '@/components/ui/PlayerFigure';
import { Press } from '@/components/ui/Pressable';
import { AdSlot } from '@/monetization/AdSlot';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { MatchListSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { formatDate, formatNumber } from '@/lib/format';
import { useLocale } from '@/lib/useLocale';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Tab = 'matches' | 'squad' | 'transfers' | 'info';

function Squad({ squad }: { squad: Player[] }) {
  const c = useTheme();
  const { t } = useTranslation();
  const groups = (['G', 'D', 'M', 'F'] as const)
    .map((p) => ({ p, list: squad.filter((x) => x.position === p) }))
    .filter((g) => g.list.length);
  return (
    <>
      {groups.map((g) => (
        <View key={g.p}>
          <SectionTitle>{t(`positions.group${g.p}`)}</SectionTitle>
          <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}>
            {g.list.map((p, i) => (
              <Press
                key={p.id}
                onPress={() => router.push({ pathname: '/player/[id]', params: { id: p.id } })}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                  padding: space.md,
                  borderBottomWidth: i === g.list.length - 1 ? 0 : 1,
                  borderBottomColor: c.border,
                }}
              >
                <PlayerFigure
                  kit={kitFor(
                    p.currentTeam,
                    p.position === 'G' ? goalkeeperKit(p.currentTeam) : null,
                  )}
                  number={p.shirtNumber}
                  size={34}
                  illustration={p.illustration ?? null}
                  photoUrl={p.photoUrl}
                />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text variant="caption" tone="tertiary">
                    {[
                      p.nationality?.name,
                      p.birthDate ? t('player.age', { age: ageAt(p.birthDate) }) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              </Press>
            ))}
          </View>
        </View>
      ))}
    </>
  );
}

export default function TeamScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const { t } = useTranslation();
  const { tz, locale } = useLocale();
  const q = useTeam(id);
  const d = q.data?.data;
  const [tab, setTab] = useState<Tab>('matches');
  const tabs = [
    { key: 'matches' as const, label: t('team.tabMatches') },
    ...(d?.squad?.length ? [{ key: 'squad' as const, label: t('team.tabSquad') }] : []),
    { key: 'transfers' as const, label: t('team.tabTransfers') },
    { key: 'info' as const, label: t('team.tabInfo') },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader
        right={
          d ? (
            <FavoriteButton
              item={{
                kind: 'team',
                id: d.team.id,
                label: d.team.name,
                subtitle: d.team.country.name,
                color: d.team.color,
                code: d.team.code,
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
              alignItems: 'center',
              gap: space.sm,
              paddingHorizontal: space.lg,
              paddingBottom: space.lg,
            }}
          >
            <Crest
              name={d.team.name}
              code={d.team.code}
              color={d.team.color}
              logoUrl={d.team.logoUrl}
              size={76}
            />
            <Text variant="title" align="center">
              {d.team.name}
            </Text>
            <Text variant="label" tone="secondary">
              {d.team.country.name}
              {d.team.gender === 'women' ? ` · ${t('competition.women')}` : ''}
            </Text>
          </View>
          <DataBanner meta={q.data?.meta} />
          <View style={{ backgroundColor: c.bg }}>
            <SegmentedTabs items={tabs} value={tab} onChange={setTab} />
          </View>
          <Animated.View key={tab} entering={FadeIn.duration(200)} style={{ padding: space.lg }}>
            {tab === 'matches' ? (
              <>
                {d.upcoming.length ? (
                  <>
                    <SectionTitle>{t('competition.upcoming')}</SectionTitle>
                    <MatchList matches={d.upcoming} showCompetition />
                  </>
                ) : null}
                {d.recent.length ? (
                  <>
                    <SectionTitle>{t('competition.recent')}</SectionTitle>
                    <MatchList matches={d.recent} showCompetition />
                  </>
                ) : null}
                {!d.upcoming.length && !d.recent.length ? (
                  <EmptyState title={t('home.noMatchesTitle')} />
                ) : null}
              </>
            ) : null}
            {tab === 'squad' && d.squad ? <Squad squad={d.squad} /> : null}
            {tab === 'transfers' ? (
              <>
                <Text variant="caption" tone="tertiary" style={{ marginBottom: space.md }}>
                  {t('team.transferConfirmedOnly')}
                </Text>
                {d.transfers?.length ? (
                  <View
                    style={{
                      backgroundColor: c.surface,
                      borderRadius: radius.lg,
                      overflow: 'hidden',
                    }}
                  >
                    {d.transfers.map((tr, i) => {
                      const incoming = tr.to?.id === d.team.id;
                      const other = incoming ? tr.from : tr.to;
                      return (
                        <Press
                          key={tr.id}
                          onPress={() =>
                            router.push({ pathname: '/player/[id]', params: { id: tr.player.id } })
                          }
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: space.md,
                            padding: space.md,
                            borderBottomWidth: i === d.transfers!.length - 1 ? 0 : 1,
                            borderBottomColor: c.border,
                          }}
                        >
                          <View
                            style={{
                              backgroundColor: incoming ? c.accentSoft : c.dangerSoft,
                              borderRadius: radius.sm,
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                            }}
                          >
                            <Text variant="micro" style={{ color: incoming ? c.accent : c.danger }}>
                              {incoming ? t('team.transferIn') : t('team.transferOut')}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text variant="bodyStrong" numberOfLines={1}>
                              {tr.player.name}
                            </Text>
                            <Text variant="caption" tone="tertiary" numberOfLines={1}>
                              {other?.name ?? t('common.notAvailable')} ·{' '}
                              {t(`team.transferKind.${tr.kind}`)}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text variant="caption" tone="secondary">
                              {formatDate(tr.date, 'UTC', locale)}
                            </Text>
                            <Text variant="caption" tone="tertiary">
                              {tr.fee
                                ? `${formatNumber(tr.fee.amount, locale)} ${tr.fee.currency}`
                                : t('team.feeUndisclosed')}
                            </Text>
                          </View>
                        </Press>
                      );
                    })}
                  </View>
                ) : (
                  <EmptyState icon="swap-horizontal-outline" title={t('team.noTransfers')} />
                )}
              </>
            ) : null}
            {tab === 'info' ? (
              <Card style={{ paddingVertical: 0 }}>
                <InfoRow label={t('team.country')} value={d.team.country.name} />
                <InfoRow
                  label={t('team.founded')}
                  value={d.team.founded ?? t('common.notAvailable')}
                />
                <InfoRow
                  label={t('team.stadium')}
                  value={d.team.venue?.name ?? t('common.notAvailable')}
                />
                <InfoRow
                  label={t('team.capacity')}
                  value={
                    d.team.venue?.capacity
                      ? formatNumber(d.team.venue.capacity, locale)
                      : t('common.notAvailable')
                  }
                />
                <InfoRow
                  label={t('team.coach')}
                  value={d.team.coach?.name ?? t('common.notAvailable')}
                />
                <InfoRow
                  label={t('team.competitions')}
                  value={d.competitions.map((x) => x.name).join(', ') || t('common.notAvailable')}
                  last
                />
              </Card>
            ) : null}
            <Text variant="caption" tone="tertiary" align="center" style={{ marginTop: space.lg }}>
              {formatDate(d.team.provenance.fetchedAt, tz, locale, {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
            <View style={{ marginTop: space.lg }}>
              <AdSlot placement="team_page" />
            </View>
          </Animated.View>
        </ScrollView>
      ) : null}
    </View>
  );
}
