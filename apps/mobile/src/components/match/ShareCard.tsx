/**
 * Carte de score partageable (image). Version gratuite : bandeau « Partagé avec … » (bouche-à-
 * oreille) ; Premium : carte sans bandeau. Aucune donnée inventée : score, statut et buteurs
 * proviennent du centre de match.
 */
import type { Match, MatchEvent } from '@pf/domain';
import { compareEvents, formatEventMinute } from '@pf/domain';
import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { formatDate, formatKickoff } from '@/lib/format';
import { statusDisplay } from '@/lib/match';
import { useLocale } from '@/lib/useLocale';
import { dark, fonts, radius, space } from '@/theme/tokens';
import { BallIcon, BrandMark } from '../icons/SportIcons';
import { Crest } from '../ui/Crest';
import { kitFor, PlayerFigure } from '../ui/PlayerFigure';
import { Text } from '../ui/Text';

export type ShareCardHandle = React.ComponentRef<typeof View>;

export const ShareCard = forwardRef<
  ShareCardHandle,
  { match: Match; events: MatchEvent[]; branded: boolean }
>(function ShareCard({ match: m, events, branded }, ref) {
  const { t } = useTranslation();
  const { tz, locale } = useLocale();
  const c = dark; // la carte garde son identité, quel que soit le thème
  const st = statusDisplay(m, t, new Date(), formatKickoff(m.kickoff, tz, locale));
  const goals = events.filter((e) => e.type === 'goal' && !e.cancelled).sort(compareEvents);
  const scorers = (side: 'home' | 'away') =>
    goals
      .filter((g) => g.side === side && g.type === 'goal' && g.player)
      .map(
        (g) =>
          `${g.type === 'goal' ? g.player?.name.split(' ').slice(-1)[0] : ''} ${formatEventMinute(g.minute, g.extraMinute)}`,
      );
  const Side = ({ side }: { side: 'home' | 'away' }) => (
    <View style={{ flex: 1, alignItems: 'center', gap: space.sm }}>
      <PlayerFigure kit={kitFor(m[side])} size={74} hideNumber />
      <Crest
        name={m[side].name}
        code={m[side].code}
        color={m[side].color}
        logoUrl={m[side].logoUrl}
        size={30}
      />
      <Text variant="bodyStrong" align="center" numberOfLines={2} style={{ color: c.text }}>
        {m[side].name}
      </Text>
      {scorers(side).map((s, i) => (
        <Text key={i} variant="caption" align="center" style={{ color: c.textSecondary }}>
          {s}
        </Text>
      ))}
    </View>
  );
  return (
    <View
      ref={ref}
      collapsable={false}
      style={{
        width: 340,
        backgroundColor: c.bg,
        borderRadius: radius.xl,
        padding: space.xl,
        gap: space.lg,
        borderWidth: 1,
        borderColor: c.borderStrong,
      }}
    >
      <Text
        variant="micro"
        align="center"
        style={{ color: c.textTertiary, textTransform: 'uppercase' }}
      >
        {m.competition.name} ·{' '}
        {formatDate(m.kickoff, tz, locale, { day: 'numeric', month: 'short', year: 'numeric' })}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <Side side="home" />
        <View style={{ alignItems: 'center', paddingTop: 40, minWidth: 90 }}>
          <Text
            style={{
              fontFamily: fonts.displayBold,
              fontSize: 46,
              lineHeight: 50,
              color: c.accent,
            }}
          >
            {m.score.current.home ?? '–'}–{m.score.current.away ?? '–'}
          </Text>
          <Text variant="label" style={{ color: c.textSecondary }}>
            {st.minute ?? st.label}
          </Text>
          {goals.length ? <BallIcon size={14} color={c.textTertiary} /> : null}
        </View>
        <Side side="away" />
      </View>
      {m.provenance.source === 'demo' ? (
        <Text variant="micro" align="center" style={{ color: c.warning }}>
          {t('banner.demo')}
        </Text>
      ) : null}
      {branded ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: space.sm,
            paddingTop: space.sm,
            borderTopWidth: 1,
            borderTopColor: c.border,
          }}
        >
          <BrandMark size={20} color={c.surfaceHigh} accent={c.accentFill} />
          <Text variant="caption" style={{ color: c.textSecondary }}>
            {t('share.madeWith')}
          </Text>
        </View>
      ) : null}
    </View>
  );
});
