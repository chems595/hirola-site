import { View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import type { TypeVariant } from '@/theme/tokens';
import { Text } from '../ui/Text';

/** Chiffre de score qui glisse à chaque changement (respecte la réduction des animations). */
export function AnimatedScore({
  value,
  variant = 'scoreSmall',
  tone = 'primary',
  dim,
}: {
  value: number | null;
  variant?: TypeVariant;
  tone?: 'primary' | 'live' | 'secondary' | 'accent';
  dim?: boolean;
}) {
  return (
    <View style={{ overflow: 'hidden', alignItems: 'center' }}>
      <Animated.View
        key={String(value)}
        entering={value === null ? FadeIn : SlideInDown.springify().damping(16)}
      >
        <Text variant={variant} tone={tone} tabular style={dim ? { opacity: 0.55 } : undefined}>
          {value === null ? '–' : value}
        </Text>
      </Animated.View>
    </View>
  );
}
