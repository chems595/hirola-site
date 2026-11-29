import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import {
  Platform,
  Pressable as RNPressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';

const APressable = Animated.createAnimatedComponent(RNPressable);

export interface PressProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Retour tactile léger (désactivé sur le web). */
  haptic?: boolean;
  /** Échelle au toucher (micro-interaction). */
  scale?: number;
  highlight?: boolean;
}

export function Press({
  children,
  style,
  haptic = false,
  scale = 0.98,
  highlight = true,
  onPressIn,
  onPressOut,
  onPress,
  ...rest
}: PressProps) {
  const c = useTheme();
  const s = useSharedValue(1);
  const bg = useSharedValue(0);
  const anim = useAnimatedStyle(() => ({
    transform: [{ scale: s.value }],
    backgroundColor: highlight && bg.value > 0 ? c.surfacePressed : undefined,
  }));
  return (
    <APressable
      {...rest}
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      onPressIn={(e) => {
        s.set(withSpring(scale, { damping: 20, stiffness: 400 }));
        bg.set(withTiming(1, { duration: 60 }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.set(withSpring(1, { damping: 16, stiffness: 300 }));
        bg.set(withTiming(0, { duration: 160 }));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic && Platform.OS !== 'web') void Haptics.selectionAsync();
        onPress?.(e);
      }}
      style={[style, anim]}
    >
      {children}
    </APressable>
  );
}
