import { ageAt, PROVIDER_LABELS } from '@pf/domain';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { usePlayer } from '@/api/queries';
import { Card, InfoRow, SectionTitle, SourceNote } from '@/components/ui/Card';
import { Crest } from '@/components/ui/Crest';
import { DataBanner } from '@/components/ui/DataBanner';
import { FavoriteButton } from '@/components/ui/FavoriteButton';
import { Press } from '@/components/ui/Pressable';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { formatDate, formatMoney } from '@/lib/format';
import { useLocale } from '@/lib/useLocale';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

function Stat({ v, l }: { v: number | string; l: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text variant="display" tabular style={{ fontSize: 28, lineHeight: 32 }}>
        {v}
      </Text>
      <Text variant="caption" tone="tertiary">
        {l}
      </Text>
    </View>
  );
}

export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const { t } = useTranslation();
  const { locale } = useLocale();
  const q = usePlayer(id);
  const p = q.data?.data;
  const na = t('common.notAvailable');
  const totals = p?.seasonStats.reduce(
    (a, s) => ({
      apps: a.apps + (s.appearances ?? 0),
      goals: a.goals + (s.goals ?? 0),
      assists: a.assists + (s.assists ?? 0),
      minutes: a.minutes + (s.minutes ?? 0),
    }),
    { apps: 0, goals: 0, assists: 0, minutes: 0 },
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader
        right={
          p ? (
            <FavoriteButton
              item={{ kind: 'player', id: p.id, label: p.name, subtitle: p.currentTeam?.name }}
            />
          ) : null
        }
      />
      {q.isPending ? (
        <View style={{ padding: space.lg, gap: space.lg }}>
          <Skeleton height={100} />
          <Skeleton height={240} />
        </View>
      ) : q.isError && !p ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : p ? (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xxxl }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.lg,
              marginBottom: space.lg,
            }}
          >
            <View
              style={{
                width: 76,
                height: 76,
                borderRadius: 38,
                backgroundColor: c.surfaceHigh,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text variant="display" tone="secondary">
                {p.shirtNumber ?? (p.lastName ?? p.name).slice(0, 1)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="title">{p.name}</Text>
              {p.currentTeam ? (
                <Press
                  highlight={false}
                  onPress={() =>
                    router.push({ pathname: '/team/[id]', params: { id: p.currentTeam!.id } })
                  }
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.sm,
                    marginTop: 4,
                  }}
                >
                  <Crest
                    name={p.currentTeam.name}
                    code={p.currentTeam.code}
                    color={p.currentTeam.color}
                    size={18}
                  />
                  <Text tone="secondary">{p.currentTeam.name}</Text>
                </Press>
              ) : null}
            </View>
          </View>
          <DataBanner meta={q.data?.meta} />
          {totals ? (
            <Card style={{ flexDirection: 'row' }}>
              <Stat v={totals.apps} l={t('player.apps')} />
              <Stat v={totals.goals} l={t('player.goals')} />
              <Stat v={totals.assists} l={t('player.assists')} />
              <Stat v={totals.minutes} l={t('player.minutes')} />
            </Card>
          ) : null}
          <SectionTitle>{t('match.information')}</SectionTitle>
          <Card style={{ paddingVertical: 0 }}>
            <InfoRow
              label={t('player.position')}
              value={p.position ? t(`positions.${p.position}`) : na}
            />
            <InfoRow label={t('player.number')} value={p.shirtNumber ?? na} />
            <InfoRow label={t('player.nationality')} value={p.nationality?.name ?? na} />
            <InfoRow
              label={t('player.birthDate')}
              value={
                p.birthDate
                  ? `${formatDate(p.birthDate, 'UTC', locale)} (${t('player.age', { age: ageAt(p.birthDate) })})`
                  : na
              }
            />
            <InfoRow
              label={t('player.height')}
              value={p.heightCm ? t('player.heightValue', { cm: p.heightCm }) : na}
            />
            <InfoRow
              label={t('player.foot')}
              value={
                p.preferredFoot
                  ? t(
                      p.preferredFoot === 'left'
                        ? 'player.footLeft'
                        : p.preferredFoot === 'right'
                          ? 'player.footRight'
                          : 'player.footBoth',
                    )
                  : na
              }
              last
            />
          </Card>

          <SectionTitle>{t('player.marketValue')}</SectionTitle>
          <Card>
            {p.marketValue ? (
              <>
                <Text variant="display">
                  {formatMoney(p.marketValue.amount, p.marketValue.currency, locale)}
                </Text>
                <Text variant="caption" tone="tertiary">
                  {t('player.marketValueEstimate', {
                    date: formatDate(p.marketValue.asOf, 'UTC', locale),
                    source: PROVIDER_LABELS[p.marketValue.provenance.source],
                  })}
                </Text>
              </>
            ) : (
              <Text tone="secondary">{t('player.marketValueUnavailable')}</Text>
            )}
          </Card>

          {p.seasonStats.length ? (
            <>
              <SectionTitle>{t('player.seasonStats')}</SectionTitle>
              <View
                style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    padding: space.md,
                    borderBottomWidth: 1,
                    borderBottomColor: c.border,
                  }}
                >
                  <Text variant="micro" tone="tertiary" style={{ flex: 1 }} />
                  {[
                    t('player.apps'),
                    t('player.goals'),
                    t('player.assists'),
                    t('player.cards'),
                  ].map((h) => (
                    <Text
                      key={h}
                      variant="micro"
                      tone="tertiary"
                      style={{ width: 52, textAlign: 'center' }}
                    >
                      {h}
                    </Text>
                  ))}
                </View>
                {p.seasonStats.map((s, i) => (
                  <View
                    key={`${s.competition?.id}${i}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      padding: space.md,
                      borderBottomWidth: i === p.seasonStats.length - 1 ? 0 : 1,
                      borderBottomColor: c.border,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text variant="label" numberOfLines={1}>
                        {s.competition?.name ?? na}
                      </Text>
                      <Text variant="caption" tone="tertiary">
                        {s.season.label}
                      </Text>
                    </View>
                    {[s.appearances, s.goals, s.assists].map((v, k) => (
                      <Text
                        key={k}
                        variant="bodyStrong"
                        tabular
                        style={{ width: 52, textAlign: 'center' }}
                      >
                        {v ?? '—'}
                      </Text>
                    ))}
                    <View
                      style={{ width: 52, flexDirection: 'row', justifyContent: 'center', gap: 4 }}
                    >
                      <Text variant="label" style={{ color: c.yellowCard }}>
                        {s.yellowCards ?? '—'}
                      </Text>
                      <Text variant="label" style={{ color: c.redCard }}>
                        {s.redCards ?? '—'}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {p.career.length ? (
            <>
              <SectionTitle>{t('player.career')}</SectionTitle>
              <Card style={{ paddingVertical: space.sm }}>
                {[...p.career].reverse().map((e, i) => (
                  <Press
                    key={`${e.team.id}${i}`}
                    highlight={false}
                    onPress={() =>
                      router.push({ pathname: '/team/[id]', params: { id: e.team.id } })
                    }
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: space.md,
                      paddingVertical: space.sm,
                    }}
                  >
                    <Crest name={e.team.name} code={e.team.code} color={e.team.color} size={24} />
                    <Text style={{ flex: 1 }} numberOfLines={1}>
                      {e.team.name}
                      {e.kind === 'loan' ? ` (${t('player.loan')})` : ''}
                    </Text>
                    <Text variant="caption" tone="tertiary">
                      {e.from?.slice(0, 4) ?? '?'} – {e.to ? e.to.slice(0, 4) : t('player.present')}
                    </Text>
                  </Press>
                ))}
              </Card>
            </>
          ) : null}
          <SourceNote
            source={t('common.source', { source: PROVIDER_LABELS[p.provenance.source] })}
          />
        </ScrollView>
      ) : null}
    </View>
  );
}
