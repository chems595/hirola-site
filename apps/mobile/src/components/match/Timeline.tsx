import { compareEvents, formatEventMinute, type Match, type MatchEvent } from '@pf/domain';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BallIcon, CardIcon, MissIcon, SubIcon, VarIcon, WhistleIcon } from '../icons/SportIcons';
import { Press } from '../ui/Pressable';
import { Text } from '../ui/Text';

function EventIcon({ e }: { e: MatchEvent }) {
  const c = useTheme();
  switch (e.type) {
    case 'goal':
      return (
        <BallIcon
          size={18}
          color={e.cancelled ? c.textTertiary : e.kind === 'own_goal' ? c.danger : c.text}
          secondary={e.cancelled ? 'transparent' : c.accentSoft}
        />
      );
    case 'card':
      return (
        <CardIcon
          size={18}
          color={e.kind === 'yellow' ? c.yellowCard : c.redCard}
          second={e.kind === 'second_yellow'}
        />
      );
    case 'substitution':
      return <SubIcon size={18} color={c.win} secondary={c.loss} />;
    case 'var':
      return <VarIcon size={18} color={c.info} />;
    case 'missed_penalty':
      return <MissIcon size={18} color={c.danger} />;
    case 'shootout_kick':
      return e.scored ? (
        <BallIcon size={16} color={c.win} />
      ) : (
        <MissIcon size={16} color={c.danger} />
      );
  }
}

function useDescribe() {
  const { t } = useTranslation();
  return (
    e: MatchEvent,
  ): { title: string; subtitle: string | null; playerId: string | null; struck: boolean } => {
    switch (e.type) {
      case 'goal': {
        const suffix =
          e.kind === 'own_goal'
            ? ` (${t('match.ownGoal')})`
            : e.kind === 'penalty'
              ? ` (${t('match.penaltyGoal')})`
              : '';
        const name = e.player?.name ?? t('common.notAvailable');
        const sub = e.cancelled
          ? t('match.goalCancelled')
          : e.assist
            ? t('match.assist', { name: e.assist.name })
            : null;
        return {
          title: `${name}${suffix}`,
          subtitle: sub,
          playerId: e.player?.id ?? null,
          struck: e.cancelled,
        };
      }
      case 'card':
        return {
          title: e.player?.name ?? t('common.notAvailable'),
          subtitle:
            e.kind === 'yellow'
              ? t('match.yellowCard')
              : e.kind === 'red'
                ? t('match.redCard')
                : t('match.secondYellow'),
          playerId: e.player?.id ?? null,
          struck: false,
        };
      case 'substitution':
        return {
          title: e.playerIn?.name ?? t('common.notAvailable'),
          subtitle: e.playerOut ? `↓ ${e.playerOut.name}` : null,
          playerId: e.playerIn?.id ?? null,
          struck: false,
        };
      case 'var': {
        const label =
          e.decision === 'goal_cancelled'
            ? t('match.varGoalCancelled')
            : e.decision === 'penalty_awarded'
              ? t('match.varPenaltyAwarded')
              : e.decision === 'penalty_cancelled'
                ? t('match.varPenaltyCancelled')
                : t('match.varOther');
        return {
          title: label,
          subtitle: e.player?.name ?? null,
          playerId: e.player?.id ?? null,
          struck: false,
        };
      }
      case 'missed_penalty':
        return {
          title: e.player?.name ?? t('common.notAvailable'),
          subtitle: t('match.missedPenalty'),
          playerId: e.player?.id ?? null,
          struck: false,
        };
      case 'shootout_kick':
        return {
          title: e.player?.name ?? t('common.notAvailable'),
          subtitle: e.scored ? t('match.kickScored') : t('match.kickMissed'),
          playerId: e.player?.id ?? null,
          struck: false,
        };
    }
  };
}

function Divider({ label, score }: { label: string; score?: string }) {
  const c = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        marginVertical: space.md,
      }}
    >
      <View style={{ flex: 1, height: 1, backgroundColor: c.border }} />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          backgroundColor: c.surfaceHigh,
          borderRadius: radius.pill,
          paddingHorizontal: space.md,
          paddingVertical: 4,
        }}
      >
        <WhistleIcon size={13} color={c.textSecondary} />
        <Text variant="caption" tone="secondary">
          {label}
          {score ? ` · ${score}` : ''}
        </Text>
      </View>
      <View style={{ flex: 1, height: 1, backgroundColor: c.border }} />
    </View>
  );
}

/** Chronologie en miroir : domicile à gauche, extérieur à droite, minute au centre. */
export function Timeline({ match, events }: { match: Match; events: MatchEvent[] }) {
  const c = useTheme();
  const { t } = useTranslation();
  const describe = useDescribe();
  const regular = events.filter((e) => e.type !== 'shootout_kick').sort(compareEvents);
  const kicks = events.filter((e) => e.type === 'shootout_kick').sort(compareEvents);
  const ht = match.score.halftime;
  const started = !['scheduled', 'time_tbd', 'postponed', 'cancelled'].includes(match.status);
  const htReached = ht !== null;
  const ended = match.status.startsWith('finished');

  const renderEvent = (e: MatchEvent, i: number) => {
    const d = describe(e);
    const home = e.side === 'home';
    const content = (
      <Press
        highlight={false}
        disabled={!d.playerId || d.playerId.includes('unknown')}
        onPress={() =>
          d.playerId && router.push({ pathname: '/player/[id]', params: { id: d.playerId } })
        }
        style={{
          flexDirection: home ? 'row' : 'row-reverse',
          alignItems: 'center',
          gap: space.sm,
          flex: 1,
        }}
      >
        <EventIcon e={e} />
        <View style={{ flexShrink: 1, alignItems: home ? 'flex-start' : 'flex-end' }}>
          <Text
            variant={e.type === 'goal' && !e.cancelled ? 'bodyStrong' : 'body'}
            numberOfLines={1}
            style={
              d.struck ? { textDecorationLine: 'line-through', color: c.textTertiary } : undefined
            }
          >
            {d.title}
          </Text>
          {d.subtitle ? (
            <Text variant="caption" tone="tertiary" numberOfLines={1}>
              {d.subtitle}
            </Text>
          ) : null}
        </View>
      </Press>
    );
    return (
      <Animated.View
        key={e.id}
        entering={FadeInDown.delay(Math.min(i, 12) * 25).duration(260)}
        style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}
      >
        <View style={{ flex: 1 }}>{home ? content : null}</View>
        <View style={{ width: 56, alignItems: 'center' }}>
          <View
            style={{
              backgroundColor: e.type === 'goal' && !e.cancelled ? c.accentSoft : c.surfaceHigh,
              borderRadius: radius.sm,
              paddingHorizontal: 6,
              paddingVertical: 2,
            }}
          >
            <Text
              variant="minute"
              style={{
                color: e.type === 'goal' && !e.cancelled ? c.accent : c.textSecondary,
                fontSize: 14,
              }}
            >
              {e.type === 'shootout_kick'
                ? String(e.order)
                : formatEventMinute(e.minute, e.extraMinute)}
            </Text>
          </View>
        </View>
        <View style={{ flex: 1 }}>{!home ? content : null}</View>
      </Animated.View>
    );
  };

  if (!started) return null;
  const first = regular.filter((e) => e.minute <= 45);
  const rest = regular.filter((e) => e.minute > 45);
  return (
    <View>
      {/* Ordre chronologique : 1re période, mi-temps, 2e période (+ prolongations), fin */}
      {first.map(renderEvent)}
      {htReached ? (
        <Divider label={t('match.halfTime')} score={`${ht.home ?? '-'}–${ht.away ?? '-'}`} />
      ) : null}
      {rest.map((e, i) => renderEvent(e, i + first.length))}
      {kicks.length ? (
        <>
          <Divider
            label={t('match.shootout')}
            score={
              match.score.penalties
                ? `${match.score.penalties.home}–${match.score.penalties.away}`
                : undefined
            }
          />
          {kicks.map((e, i) => renderEvent(e, i))}
        </>
      ) : null}
      {ended ? (
        <Divider
          label={t('match.fullTime')}
          score={`${match.score.current.home}–${match.score.current.away}`}
        />
      ) : null}
    </View>
  );
}
