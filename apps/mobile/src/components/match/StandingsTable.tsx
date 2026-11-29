import type { StandingGroup } from '@pf/domain';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Crest } from '../ui/Crest';
import { Press } from '../ui/Pressable';
import { Text } from '../ui/Text';

export function FormBadge({ r }: { r: 'W' | 'D' | 'L' }) {
  const c = useTheme();
  const { t } = useTranslation();
  const bg = r === 'W' ? c.win : r === 'D' ? c.draw : c.loss;
  return (
    <View
      style={{
        width: 16,
        height: 16,
        borderRadius: 4,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="micro" style={{ color: '#FFFFFF', fontSize: 9.5, letterSpacing: 0 }}>
        {t(`form.${r}`)}
      </Text>
    </View>
  );
}

function Num({ v, w = 28, strong }: { v: string | number; w?: number; strong?: boolean }) {
  const c = useTheme();
  return (
    <Text
      variant={strong ? 'bodyStrong' : 'label'}
      tabular
      align="center"
      style={{ width: w, color: strong ? c.text : c.textSecondary }}
    >
      {v}
    </Text>
  );
}

export function StandingsTable({
  group,
  highlight = [],
  showForm = true,
}: {
  group: StandingGroup;
  highlight?: string[];
  showForm?: boolean;
}) {
  const c = useTheme();
  const { t } = useTranslation();
  const zoneColor = (k?: string) =>
    k === 'continental' || k === 'promotion'
      ? c.info
      : k === 'relegation'
        ? c.loss
        : k === 'playoff'
          ? c.warning
          : 'transparent';
  const zones = [
    ...new Map(group.rows.filter((r) => r.zone).map((r) => [r.zone!.label, r.zone!])).values(),
  ];
  return (
    <View>
      {group.name ? (
        <Text
          variant="micro"
          tone="tertiary"
          style={{ marginBottom: space.sm, textTransform: 'uppercase' }}
        >
          {t('competition.group', { name: group.name })}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingVertical: space.sm,
          paddingHorizontal: space.sm,
        }}
      >
        <Text variant="micro" tone="tertiary" style={{ width: 26 }}>
          #
        </Text>
        <Text variant="micro" tone="tertiary" style={{ flex: 1 }}>
          {t('competition.colTeam')}
        </Text>
        <Num v={t('competition.colPlayed')} />
        <Num v={t('competition.colDiff')} w={34} />
        <Num v={t('competition.colPoints')} w={34} />
        {showForm ? (
          <Text variant="micro" tone="tertiary" align="center" style={{ width: 92 }}>
            {t('competition.colForm')}
          </Text>
        ) : null}
      </View>
      {group.rows.map((r) => {
        const hl = highlight.includes(r.team.id);
        return (
          <Press
            key={r.team.id}
            highlight
            onPress={() => router.push({ pathname: '/team/[id]', params: { id: r.team.id } })}
            accessibilityLabel={`${r.rank}. ${r.team.name}, ${r.points} pts`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 9,
              paddingHorizontal: space.sm,
              borderRadius: radius.sm,
              backgroundColor: hl ? c.accentSoft : 'transparent',
            }}
          >
            <View
              style={{
                position: 'absolute',
                left: 0,
                top: 8,
                bottom: 8,
                width: 3,
                borderRadius: 2,
                backgroundColor: zoneColor(r.zone?.kind),
              }}
            />
            <Text variant="label" tabular style={{ width: 26, color: c.textSecondary }}>
              {r.rank}
            </Text>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Crest
                name={r.team.name}
                code={r.team.code}
                color={r.team.color}
                logoUrl={r.team.logoUrl}
                size={18}
              />
              <Text
                variant={hl ? 'bodyStrong' : 'body'}
                numberOfLines={1}
                style={{ flexShrink: 1 }}
              >
                {r.team.name}
              </Text>
            </View>
            <Num v={r.played} />
            <Num v={r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference} w={34} />
            <Num v={r.points} w={34} strong />
            {showForm ? (
              <View style={{ width: 92, flexDirection: 'row', gap: 2, justifyContent: 'flex-end' }}>
                {(r.form ?? []).map((f, i) => (
                  <FormBadge key={i} r={f} />
                ))}
              </View>
            ) : null}
          </Press>
        );
      })}
      {zones.length ? (
        <View style={{ marginTop: space.md, gap: 6 }}>
          {zones.map((z) => (
            <View
              key={z.label}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
            >
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 3,
                  backgroundColor: zoneColor(z.kind),
                }}
              />
              <Text variant="caption" tone="secondary">
                {z.label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
