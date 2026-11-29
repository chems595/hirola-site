import type { Match } from '@pf/domain';
import { View } from 'react-native';
import { formatDate } from '@/lib/format';
import { useLocale, useNow } from '@/lib/useLocale';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Text } from '../ui/Text';
import { MatchRow } from './MatchRow';

/** Liste compacte de matchs (fiches équipe/compétition, face-à-face), avec date. */
export function MatchList({
  matches,
  showCompetition = false,
  showDate = true,
}: {
  matches: Match[];
  showCompetition?: boolean;
  showDate?: boolean;
}) {
  const c = useTheme();
  const { tz, locale } = useLocale();
  const now = useNow();
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}>
      {matches.map((m, i) => (
        <View
          key={m.id}
          style={{
            borderBottomWidth: i === matches.length - 1 ? 0 : 1,
            borderBottomColor: c.border,
          }}
        >
          {showDate ? (
            <Text
              variant="micro"
              tone="tertiary"
              style={{
                paddingHorizontal: space.md,
                paddingTop: space.sm,
                textTransform: 'uppercase',
              }}
            >
              {formatDate(m.kickoff, tz, locale, {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
              {showCompetition ? ` · ${m.competition.name}` : m.round ? ` · ${m.round}` : ''}
            </Text>
          ) : null}
          <MatchRow match={m} tz={tz} locale={locale} now={now} compact showFavorite={false} />
        </View>
      ))}
    </View>
  );
}
