import type { MatchStatistics, TeamStatLine } from '@pf/domain';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { formatNumber } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Text } from '../ui/Text';

function fmt(v: number | null, unit: TeamStatLine['unit'], locale: string): string {
  if (v === null) return '—';
  if (unit === 'percent') return `${formatNumber(v, locale)} %`;
  if (unit === 'decimal') return formatNumber(v, locale, 2);
  return formatNumber(v, locale);
}

function Bar({
  ratio,
  align,
  strong,
  delay,
}: {
  ratio: number;
  align: 'left' | 'right';
  strong: boolean;
  delay: number;
}) {
  const c = useTheme();
  const reduced = useReducedMotion();
  const w = useSharedValue(reduced ? ratio : 0);
  useEffect(() => {
    w.value = reduced
      ? ratio
      : withDelay(delay, withTiming(ratio, { duration: 600, easing: Easing.out(Easing.cubic) }));
  }, [ratio, reduced, delay, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View
      style={{
        flex: 1,
        height: 6,
        borderRadius: 3,
        backgroundColor: c.surfaceHigh,
        overflow: 'hidden',
        alignItems: align === 'left' ? 'flex-end' : 'flex-start',
      }}
    >
      <Animated.View
        style={[
          {
            height: 6,
            borderRadius: 3,
            backgroundColor: strong ? (align === 'left' ? c.accent : c.info) : c.textTertiary,
          },
          style,
        ]}
      />
    </View>
  );
}

/** Statistiques comparées. Seules les lignes FOURNIES par la source sont affichées. */
export function StatBars({ stats, locale }: { stats: MatchStatistics; locale: string }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: space.lg }}>
      {stats.lines.map((l, i) => {
        const h = l.home ?? 0;
        const a = l.away ?? 0;
        const total = h + a;
        const rh = total > 0 ? h / total : 0;
        const ra = total > 0 ? a / total : 0;
        return (
          <View
            key={l.key}
            style={{ gap: 6 }}
            accessibilityLabel={`${t(`stats.${l.key}`)}: ${fmt(l.home, l.unit, locale)} – ${fmt(l.away, l.unit, locale)}`}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'baseline',
              }}
            >
              <Text variant="bodyStrong" tabular style={{ minWidth: 56 }}>
                {fmt(l.home, l.unit, locale)}
              </Text>
              <Text variant="label" tone="secondary" align="center" style={{ flex: 1 }}>
                {t(`stats.${l.key}`)}
              </Text>
              <Text variant="bodyStrong" tabular align="right" style={{ minWidth: 56 }}>
                {fmt(l.away, l.unit, locale)}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Bar ratio={rh} align="left" strong={h >= a} delay={i * 30} />
              <Bar ratio={ra} align="right" strong={a >= h} delay={i * 30} />
            </View>
          </View>
        );
      })}
    </View>
  );
}
