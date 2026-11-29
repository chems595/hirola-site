import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Press } from './Pressable';
import { Text } from './Text';

export function Chip({
  label,
  selected,
  onPress,
  left,
  count,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  left?: ReactNode;
  count?: number | null;
}) {
  const c = useTheme();
  return (
    <Press
      onPress={onPress}
      haptic
      highlight={false}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: space.md,
        height: 32,
        borderRadius: radius.pill,
        backgroundColor: selected ? c.accentFill : c.surface,
        borderWidth: 1,
        borderColor: selected ? c.accentFill : c.border,
      }}
    >
      {left}
      <Text variant="label" style={{ color: selected ? c.textOnAccent : c.text }}>
        {label}
      </Text>
      {count !== undefined && count !== null ? (
        <View
          style={{
            minWidth: 18,
            paddingHorizontal: 5,
            height: 18,
            borderRadius: 9,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: selected ? 'rgba(0,0,0,0.12)' : c.surfaceHigh,
          }}
        >
          <Text variant="micro" style={{ color: selected ? c.textOnAccent : c.textSecondary }}>
            {count}
          </Text>
        </View>
      ) : null}
    </Press>
  );
}
