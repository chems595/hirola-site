/** Centre de match : en-tête de score, résumé, statistiques, compositions, classement, face-à-face. */
import type { Match, MatchDetail } from '@pf/domain';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, RefreshControl, ScrollView, Share, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useCompetition, useHeadToHead, useMatch } from '@/api/queries';
import { AnimatedScore } from '@/components/match/AnimatedScore';
import { MatchList } from '@/components/match/MatchList';
import { ShareCard, type ShareCardHandle } from '@/components/match/ShareCard';
import { shareViewAsImage } from '@/lib/shareImage';
import { useIsPremium } from '@/monetization/config';
import { hasFullGrid, Pitch } from '@/components/match/Pitch';
import { StandingsTable } from '@/components/match/StandingsTable';
import { StatBars } from '@/components/match/StatBars';
import { Timeline } from '@/components/match/Timeline';
import { Card, InfoRow, SectionTitle, SourceNote } from '@/components/ui/Card';
import { Crest } from '@/components/ui/Crest';
import { DataBanner } from '@/components/ui/DataBanner';
import { FavoriteButton } from '@/components/ui/FavoriteButton';
import { LiveDot } from '@/components/ui/LiveDot';
import { Press } from '@/components/ui/Pressable';
import { AdSlot } from '@/monetization/AdSlot';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { formatDate, formatKickoff, formatTimeAgo } from '@/lib/format';
import { hasScore, isLive, statusDisplay } from '@/lib/match';
import { useLocale, useNow } from '@/lib/useLocale';
import { useLiveTopic } from '@/realtime/LiveProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { PROVIDER_LABELS } from '@pf/domain';

type Tab = 'summary' | 'stats' | 'lineups' | 'standings' | 'h2h';

function ScoreTeam({ m, side }: { m: Match; side: 'home' | 'away' }) {
  const c = useTheme();
  const team = m[side];
  return (
    <Press
      highlight={false}
      onPress={() => router.push({ pathname: '/team/[id]', params: { id: team.id } })}
      style={{ flex: 1, alignItems: 'center', gap: space.sm }}
      accessibilityLabel={team.name}
    >
      <Crest
        name={team.name}
        code={team.code}
        color={team.color}
        logoUrl={team.logoUrl}
        size={58}
      />
      <Text variant="bodyStrong" align="center" numberOfLines={2}>
        {team.name}
      </Text>
      {m.redCards[side] > 0 ? (
        <View style={{ width: 10, height: 13, borderRadius: 2, backgroundColor: c.redCard }} />
      ) : null}
    </Press>
  );
}

function ScoreHeader({ m }: { m: Match }) {
  const c = useTheme();
  const { t } = useTranslation();
  const { tz, locale } = useLocale();
  const now = useNow(10_000);
  const st = statusDisplay(m, t, now, formatKickoff(m.kickoff, tz, locale));
  const live = st.tone === 'live';
  return (
    <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
        <ScoreTeam m={m} side="home" />
        <View style={{ minWidth: 120, alignItems: 'center', paddingTop: space.xs }}>
          {hasScore(m) ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <AnimatedScore
                value={m.score.current.home}
                variant="score"
                tone={live ? 'live' : 'primary'}
              />
              <Text variant="score" tone="tertiary">
                –
              </Text>
              <AnimatedScore
                value={m.score.current.away}
                variant="score"
                tone={live ? 'live' : 'primary'}
              />
            </View>
          ) : (
            <Text variant="score" style={{ fontSize: 34 }}>
              {m.status === 'scheduled' ? formatKickoff(m.kickoff, tz, locale) : '–'}
            </Text>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
            {live ? <LiveDot size={6} /> : null}
            <Text
              variant={st.minute ? 'minute' : 'label'}
              style={{ color: live ? c.live : st.tone === 'warning' ? c.warning : c.textSecondary }}
            >
              {st.minute ?? st.label}
            </Text>
          </View>
          {m.score.penalties && m.score.penalties.home !== null ? (
            <Text variant="caption" tone="secondary">
              {t('match.penaltiesScore', {
                home: m.score.penalties.home,
                away: m.score.penalties.away,
              })}
            </Text>
          ) : null}
          {m.score.halftime && m.status !== 'halftime' && m.score.halftime.home !== null ? (
            <Text variant="caption" tone="tertiary">
              {t('match.halftimeScore', {
                home: m.score.halftime.home,
                away: m.score.halftime.away,
              })}
            </Text>
          ) : null}
          {m.status === 'scheduled' || m.status === 'time_tbd' ? (
            <Text variant="caption" tone="tertiary" style={{ marginTop: 2 }}>
              {formatDate(m.kickoff, tz, locale, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </Text>
          ) : null}
        </View>
        <ScoreTeam m={m} side="away" />
      </View>
    </View>
  );
}

function SummaryTab({ d }: { d: MatchDetail }) {
  const { t } = useTranslation();
  const { tz, locale } = useLocale();
  const m = d.match;
  const started = !['scheduled', 'time_tbd', 'postponed', 'cancelled'].includes(m.status);
  return (
    <View>
      {started ? (
        <Card>
          {d.events.length ? (
            <Timeline match={m} events={d.events} />
          ) : (
            <Text tone="secondary" align="center">
              {d.coverage.events ? t('match.noEventsYet') : t('match.noEventsCoverage')}
            </Text>
          )}
        </Card>
      ) : null}
      <SectionTitle>{t('match.information')}</SectionTitle>
      <Card style={{ paddingVertical: 0 }}>
        <InfoRow
          label={t('match.kickoff')}
          value={`${formatDate(m.kickoff, tz, locale, { weekday: 'short', day: 'numeric', month: 'short' })} · ${formatKickoff(m.kickoff, tz, locale)}`}
        />
        <InfoRow label={t('match.round')} value={m.round ?? t('common.notAvailable')} />
        <InfoRow
          label={t('match.venue')}
          value={
            m.venue
              ? `${m.venue.name}${m.venue.city ? `, ${m.venue.city}` : ''}`
              : t('common.notAvailable')
          }
        />
        <InfoRow label={t('match.referee')} value={m.referee ?? t('common.notAvailable')} last />
      </Card>
    </View>
  );
}

function LineupColumns({
  lineups: l,
  title,
  side,
}: {
  lineups: NonNullable<MatchDetail['lineups']>;
  title: string;
  side: 'starters' | 'substitutes';
}) {
  const { t } = useTranslation();
  const c = useTheme();
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      <Card style={{ paddingVertical: space.sm }}>
        {Array.from({ length: Math.max(l.home[side].length, l.away[side].length) }, (_, i) => {
          const h = l.home[side][i];
          const a = l.away[side][i];
          const cell = (p: typeof h, align: 'left' | 'right') =>
            p ? (
              <Press
                highlight={false}
                onPress={() =>
                  router.push({ pathname: '/player/[id]', params: { id: p.player.id } })
                }
                style={{
                  flex: 1,
                  flexDirection: align === 'left' ? 'row' : 'row-reverse',
                  alignItems: 'center',
                  gap: space.sm,
                  paddingVertical: 7,
                }}
              >
                <Text variant="minute" tone="tertiary" style={{ width: 22, textAlign: 'center' }}>
                  {p.number ?? ''}
                </Text>
                <View
                  style={{
                    flexShrink: 1,
                    alignItems: align === 'left' ? 'flex-start' : 'flex-end',
                  }}
                >
                  <Text numberOfLines={1}>
                    {p.player.name}
                    {p.captain ? ' ©' : ''}
                  </Text>
                  {p.position ? (
                    <Text variant="caption" tone="tertiary">
                      {t(`positions.${p.position}`)}
                    </Text>
                  ) : null}
                </View>
              </Press>
            ) : (
              <View style={{ flex: 1 }} />
            );
          return (
            <View
              key={i}
              style={{
                flexDirection: 'row',
                gap: space.md,
                borderBottomWidth: 1,
                borderBottomColor: c.border,
              }}
            >
              {cell(h, 'left')}
              {cell(a, 'right')}
            </View>
          );
        })}
      </Card>
    </>
  );
}

function LineupsTab({ d }: { d: MatchDetail }) {
  const { t } = useTranslation();
  if (!d.lineups)
    return (
      <EmptyState
        icon="people-outline"
        title={d.coverage.lineups ? t('match.lineupsNotYet') : t('match.lineupsNotCovered')}
      />
    );
  const l = d.lineups;
  const grid = hasFullGrid(l.home) && hasFullGrid(l.away);
  return (
    <View>
      <View
        style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.md }}
      >
        <Text variant="bodyStrong">{l.home.formation ?? '—'}</Text>
        <Text variant="label" tone="tertiary">
          {t('match.formation')}
        </Text>
        <Text variant="bodyStrong">{l.away.formation ?? '—'}</Text>
      </View>
      {grid ? (
        <Pitch lineups={l} />
      ) : (
        <Text tone="tertiary" align="center">
          {t('match.noGrid')}
        </Text>
      )}
      <LineupColumns lineups={l} title={t('match.starters')} side="starters" />
      <LineupColumns lineups={l} title={t('match.substitutes')} side="substitutes" />
      <SectionTitle>{t('match.coach')}</SectionTitle>
      <Card style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text>{l.home.coach?.name ?? t('common.notAvailable')}</Text>
        <Text>{l.away.coach?.name ?? t('common.notAvailable')}</Text>
      </Card>
    </View>
  );
}

function StandingsTab({ m }: { m: Match }) {
  const { t } = useTranslation();
  const q = useCompetition(m.competition.id);
  if (q.isPending) return <Skeleton height={300} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const s = q.data.data.standings;
  if (!s?.groups.length) return <EmptyState icon="list-outline" title={t('match.noStandings')} />;
  const groups = s.groups.filter((g) =>
    g.rows.some((r) => r.team.id === m.home.id || r.team.id === m.away.id),
  );
  return (
    <Card>
      {(groups.length ? groups : s.groups).map((g, i) => (
        <StandingsTable key={i} group={g} highlight={[m.home.id, m.away.id]} showForm={false} />
      ))}
    </Card>
  );
}

function H2HTab({ m }: { m: Match }) {
  const { t } = useTranslation();
  const q = useHeadToHead(m.id, true);
  if (q.isPending) return <Skeleton height={200} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const list = q.data.data.matches;
  if (!list.length) return <EmptyState icon="git-compare-outline" title={t('match.h2hEmpty')} />;
  let hw = 0,
    dr = 0,
    aw = 0;
  for (const x of list) {
    if (x.winner === 'draw') dr++;
    else if (x.winner && x[x.winner].id === m.home.id) hw++;
    else if (x.winner) aw++;
  }
  return (
    <View>
      <Card style={{ marginBottom: space.md }}>
        <Text variant="bodyStrong" align="center">
          {t('match.h2hSummary', { home: hw, draws: dr, away: aw })}
        </Text>
      </Card>
      <MatchList matches={list} showCompetition />
    </View>
  );
}

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const { t } = useTranslation();
  const { locale } = useLocale();
  const q = useMatch(id);
  useLiveTopic(id ? `match:${id}` : null);
  const [tab, setTab] = useState<Tab>('summary');
  const cardRef = useRef<ShareCardHandle>(null);
  const premium = useIsPremium();
  const d = q.data?.data;

  const tabs = useMemo(() => {
    if (!d) return [];
    const list: { key: Tab; label: string }[] = [{ key: 'summary', label: t('match.tabSummary') }];
    if (d.coverage.matchStatistics || d.statistics)
      list.push({ key: 'stats', label: t('match.tabStats') });
    if (d.coverage.lineups || d.lineups)
      list.push({ key: 'lineups', label: t('match.tabLineups') });
    if (d.coverage.standings) list.push({ key: 'standings', label: t('match.tabStandings') });
    list.push({ key: 'h2h', label: t('match.tabH2H') });
    return list;
  }, [d, t]);

  const share = async () => {
    if (!d) return;
    // Image (natif) ; sinon partage texte.
    if (await shareViewAsImage(cardRef.current)) return;
    const m = d.match;
    const score = hasScore(m) ? `${m.score.current.home}–${m.score.current.away}` : t('common.vs');
    void Share.share({
      message: `${t('match.shareText', { home: m.home.name, away: m.away.name, score, competition: m.competition.name })}${q.data?.meta.environment === 'demo' ? ` [${t('banner.demo')}]` : ''}`,
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {d && Platform.OS !== 'web' ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: -10_000, top: 0 }}>
          <ShareCard ref={cardRef} match={d.match} events={d.events} branded={!premium} />
        </View>
      ) : null}
      <ScreenHeader
        title={d?.match.competition.name}
        subtitle={d?.match.round ?? undefined}
        right={
          d ? (
            <>
              <Press
                onPress={() => void share()}
                accessibilityLabel={t('common.share')}
                style={{ padding: space.sm }}
              >
                <Ionicons name="share-outline" size={21} color={c.text} />
              </Press>
              <FavoriteButton
                item={{
                  kind: 'match',
                  id: d.match.id,
                  label: `${d.match.home.shortName} – ${d.match.away.shortName}`,
                  subtitle: d.match.competition.name,
                }}
              />
            </>
          ) : null
        }
      />
      {q.isPending ? (
        <View style={{ padding: space.lg, gap: space.lg }}>
          <Skeleton height={120} />
          <Skeleton height={300} />
        </View>
      ) : q.isError && !d ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : d ? (
        <ScrollView
          stickyHeaderIndices={[2]}
          refreshControl={
            <RefreshControl
              refreshing={q.isRefetching}
              onRefresh={() => void q.refetch()}
              tintColor={c.accent}
            />
          }
          contentContainerStyle={{ paddingBottom: space.xxxl }}
        >
          <ScoreHeader m={d.match} />
          <DataBanner meta={q.data?.meta} />
          <View style={{ backgroundColor: c.bg }}>
            <SegmentedTabs items={tabs} value={tab} onChange={setTab} />
          </View>
          <Animated.View key={tab} entering={FadeIn.duration(200)} style={{ padding: space.lg }}>
            {tab === 'summary' ? <SummaryTab d={d} /> : null}
            {tab === 'stats' ? (
              d.statistics ? (
                <Card>
                  <StatBars stats={d.statistics} locale={locale} />
                </Card>
              ) : (
                <EmptyState
                  icon="stats-chart-outline"
                  title={
                    ['scheduled', 'time_tbd'].includes(d.match.status)
                      ? t('match.noStatsYet')
                      : t('match.noStats')
                  }
                />
              )
            ) : null}
            {tab === 'lineups' ? <LineupsTab d={d} /> : null}
            {tab === 'standings' ? <StandingsTab m={d.match} /> : null}
            {tab === 'h2h' ? <H2HTab m={d.match} /> : null}
            <View style={{ marginTop: space.lg }}>
              <AdSlot placement="match_page" liveMatchOnScreen={isLive(d.match.status)} />
            </View>
            <SourceNote
              source={t('common.source', {
                source: (q.data?.meta.sources ?? []).map((s) => PROVIDER_LABELS[s]).join(', '),
              })}
              at={
                q.data?.meta.lastSyncedAt
                  ? t('common.updatedAgo', {
                      time: formatTimeAgo(q.data.meta.lastSyncedAt, locale),
                    })
                  : null
              }
            />
          </Animated.View>
        </ScrollView>
      ) : null}
    </View>
  );
}
