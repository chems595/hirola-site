import { useEffect } from 'react';
import { View, type DimensionValue, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

export function Skeleton({
  width = '100%',
  height = 14,
  style,
  round = false,
}: {
  width?: DimensionValue;
  height?: number;
  style?: ViewStyle;
  round?: boolean;
}) {
  const c = useTheme();
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!reduced)
      t.value = withRepeat(
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
      );
  }, [reduced, t]);
  const anim = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(t.value, [0, 1], [c.skeleton, c.skeletonHighlight]),
  }));
  return (
    <Animated.View
      style={[{ width, height, borderRadius: round ? height / 2 : radius.sm }, anim, style]}
    />
  );
}

/** Squelette d'une liste de matchs groupée par compétition. */
export function MatchListSkeleton({ groups = 4 }: { groups?: number }) {
  const c = useTheme();
  return (
    <View
      style={{ paddingHorizontal: space.lg, gap: space.lg, paddingTop: space.md }}
      accessibilityLabel="loading"
    >
      {Array.from({ length: groups }, (_, g) => (
        <View
          key={g}
          style={{
            backgroundColor: c.surface,
            borderRadius: radius.lg,
            padding: space.md,
            gap: space.md,
          }}
        >
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
            <Skeleton width={22} height={22} round />
            <Skeleton width="45%" height={12} />
          </View>
          {Array.from({ length: 3 }, (_, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Skeleton width={36} height={12} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width="70%" height={12} />
                <Skeleton width="55%" height={12} />
              </View>
              <Skeleton width={18} height={30} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
