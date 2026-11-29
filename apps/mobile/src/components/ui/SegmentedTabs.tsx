import { useEffect, useState } from 'react';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Press } from './Pressable';
import { Text } from './Text';

export interface TabItem<K extends string> {
  key: K;
  label: string;
  badge?: string | number | null;
}

/** Onglets avec indicateur animé (soulignement qui glisse). */
export function SegmentedTabs<K extends string>({
  items,
  value,
  onChange,
}: {
  items: TabItem<K>[];
  value: K;
  onChange: (k: K) => void;
}) {
  const c = useTheme();
  const reduced = useReducedMotion();
  const [layouts, setLayouts] = useState<Record<string, { x: number; w: number }>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  useEffect(() => {
    const l = layouts[value];
    if (!l) return;
    if (reduced) {
      x.value = withTiming(l.x, { duration: 0 });
      w.value = withTiming(l.w, { duration: 0 });
    } else {
      x.value = withSpring(l.x, { damping: 22, stiffness: 260 });
      w.value = withSpring(l.w, { damping: 22, stiffness: 260 });
    }
  }, [layouts, value, reduced, x, w]);
  const indicator = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
    width: w.value,
  }));

  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: c.border }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: space.md }}
      >
        <View style={{ flexDirection: 'row' }} accessibilityRole="tablist">
          {items.map((it) => {
            const active = it.key === value;
            return (
              <Press
                key={it.key}
                highlight={false}
                haptic
                onPress={() => onChange(it.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onLayout={(e: LayoutChangeEvent) => {
                  const { x: lx, width } = e.nativeEvent.layout;
                  setLayouts((p) =>
                    p[it.key]?.x === lx && p[it.key]?.w === width
                      ? p
                      : { ...p, [it.key]: { x: lx, w: width } },
                  );
                }}
                style={{
                  paddingHorizontal: space.md,
                  paddingVertical: space.md,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Text variant="label" style={{ color: active ? c.text : c.textTertiary }}>
                  {it.label}
                </Text>
                {it.badge ? (
                  <View
                    style={{
                      backgroundColor: c.liveSoft,
                      borderRadius: 8,
                      paddingHorizontal: 5,
                      paddingVertical: 1,
                    }}
                  >
                    <Text variant="micro" tone="live">
                      {it.badge}
                    </Text>
                  </View>
                ) : null}
              </Press>
            );
          })}
          <Animated.View
            style={[
              {
                position: 'absolute',
                bottom: 0,
                height: 2.5,
                borderRadius: 2,
                backgroundColor: c.accent,
              },
              indicator,
            ]}
          />
        </View>
      </ScrollView>
    </View>
  );
}
