import type { Match } from '@pf/domain';
import { router } from 'expo-router';
import { memo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { formatKickoff } from '@/lib/format';
import { hasScore, isWinner, statusDisplay } from '@/lib/match';
import { useLiveStatus } from '@/realtime/LiveProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { CardIcon } from '../icons/SportIcons';
import { Crest } from '../ui/Crest';
import { FavoriteButton } from '../ui/FavoriteButton';
import { Press } from '../ui/Pressable';
import { Text } from '../ui/Text';
import { AnimatedScore } from './AnimatedScore';

interface Props {
  match: Match;
  tz: string;
  locale: string;
  now: Date;
  compact?: boolean;
  showFavorite?: boolean;
  /** Affiche la compétition sous les équipes (listes multi-compétitions). */
  showCompetition?: boolean;
}

function TeamLine({
  name,
  code,
  color,
  logoUrl,
  winner,
  red,
  dim,
  compact,
}: {
  name: string;
  code: string | null;
  color: string | null;
  logoUrl: string | null;
  winner: boolean;
  red: number;
  dim: boolean;
  compact: boolean;
}) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Crest name={name} code={code} color={color} logoUrl={logoUrl} size={compact ? 18 : 20} />
      <Text
        variant={winner ? 'bodyStrong' : 'body'}
        numberOfLines={1}
        style={{
          flexShrink: 1,
          color: dim ? c.textSecondary : c.text,
          fontSize: compact ? 14 : 15,
        }}
      >
        {name}
      </Text>
      {red > 0 ? (
        <View style={{ flexDirection: 'row' }} accessibilityLabel={`${red} red`}>
          {Array.from({ length: Math.min(red, 3) }, (_, i) => (
            <CardIcon key={i} size={12} color={c.redCard} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export const MatchRow = memo(function MatchRow({
  match: m,
  tz,
  locale,
  now,
  compact = false,
  showFavorite = true,
  showCompetition = false,
}: Props) {
  const { t } = useTranslation();
  const c = useTheme();
  const reduced = useReducedMotion();
  const kickoff = formatKickoff(m.kickoff, tz, locale);
  const st = statusDisplay(m, t, now, kickoff);
  const live = st.tone === 'live';
  const finished = [
    'finished',
    'finished_after_extra_time',
    'finished_after_penalties',
    'awarded',
    'walkover',
  ].includes(m.status);
  const scored = hasScore(m);
  const homeWin = isWinner(m, 'home');
  const awayWin = isWinner(m, 'away');

  // Flash discret lors d'un but reçu en temps réel.
  const change = useLiveStatus((s) => s.lastChange[m.id]);
  const flash = useSharedValue(0);
  useEffect(() => {
    if (!change || reduced) return;
    if (change.kind === 'goal' || change.kind === 'goal_cancelled' || change.kind === 'red_card') {
      flash.value = withSequence(
        withTiming(1, { duration: 180 }),
        withTiming(0, { duration: 2200 }),
      );
    }
  }, [change, flash, reduced]);
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));

  const statusColor =
    st.tone === 'live'
      ? c.live
      : st.tone === 'warning'
        ? c.warning
        : st.tone === 'muted'
          ? c.textTertiary
          : c.textSecondary;
  const scoreTone = live ? 'live' : 'primary';
  const a11y =
    t('a11y.matchRow', { home: m.home.name, away: m.away.name, status: st.minute ?? st.label }) +
    (scored
      ? `, ${t('a11y.score', { home: m.score.current.home, away: m.score.current.away })}`
      : '');

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: space.xs }}>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            backgroundColor: c.liveSoft,
          },
          flashStyle,
        ]}
      />
      <Press
        onPress={() => router.push({ pathname: '/match/[id]', params: { id: m.id } })}
        accessibilityLabel={a11y}
        scale={0.99}
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          paddingVertical: compact ? 8 : 11,
          paddingLeft: space.md,
          gap: space.md,
        }}
      >
        <View style={{ width: 50, alignItems: 'center', gap: 2 }}>
          {st.minute ? (
            <Text variant="minute" tone="live">
              {st.minute}
            </Text>
          ) : (
            <Text
              variant="caption"
              numberOfLines={2}
              align="center"
              style={{ color: statusColor, fontFamily: live ? undefined : undefined }}
            >
              {st.label}
            </Text>
          )}
          {live ? (
            <View
              style={{
                width: 16,
                height: 2,
                borderRadius: 1,
                backgroundColor: c.live,
                opacity: 0.8,
              }}
            />
          ) : null}
        </View>
        <View style={{ flex: 1, gap: compact ? 4 : 7 }}>
          <TeamLine
            name={m.home.name}
            code={m.home.code}
            color={m.home.color}
            logoUrl={m.home.logoUrl}
            winner={homeWin}
            red={m.redCards.home}
            dim={finished && awayWin}
            compact={compact}
          />
          <TeamLine
            name={m.away.name}
            code={m.away.code}
            color={m.away.color}
            logoUrl={m.away.logoUrl}
            winner={awayWin}
            red={m.redCards.away}
            dim={finished && homeWin}
            compact={compact}
          />
          {showCompetition ? (
            <Text variant="caption" tone="tertiary" numberOfLines={1}>
              {m.competition.name}
            </Text>
          ) : null}
        </View>
        <View style={{ minWidth: 28, alignItems: 'center', gap: compact ? 4 : 7 }}>
          {scored ? (
            <>
              <AnimatedScore
                value={m.score.current.home}
                tone={scoreTone}
                dim={finished && awayWin}
              />
              <AnimatedScore
                value={m.score.current.away}
                tone={scoreTone}
                dim={finished && homeWin}
              />
            </>
          ) : null}
        </View>
        {m.score.penalties && m.score.penalties.home !== null ? (
          <View style={{ alignItems: 'center', gap: compact ? 4 : 7, marginLeft: -6 }}>
            <Text variant="caption" tone="tertiary" tabular>
              ({m.score.penalties.home})
            </Text>
            <Text variant="caption" tone="tertiary" tabular>
              ({m.score.penalties.away})
            </Text>
          </View>
        ) : null}
      </Press>
      {showFavorite ? (
        <FavoriteButton
          item={{
            kind: 'match',
            id: m.id,
            label: `${m.home.shortName} – ${m.away.shortName}`,
            subtitle: m.competition.name,
          }}
          size={18}
        />
      ) : null}
    </View>
  );
});
