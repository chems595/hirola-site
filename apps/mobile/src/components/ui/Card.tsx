import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Text } from './Text';

export function Card({
  children,
  style,
  padded = true,
}: {
  children: ReactNode;
  style?: ViewStyle;
  padded?: boolean;
}) {
  const c = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: c.surface,
          borderRadius: radius.lg,
          padding: padded ? space.lg : 0,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: space.xs,
        marginBottom: space.sm,
        marginTop: space.lg,
      }}
    >
      <Text variant="micro" tone="tertiary" style={{ textTransform: 'uppercase' }}>
        {children}
      </Text>
      {right}
    </View>
  );
}

export function InfoRow({
  label,
  value,
  last,
}: {
  label: string;
  value: ReactNode;
  last?: boolean;
}) {
  const c = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: space.md,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.border,
        gap: space.lg,
      }}
    >
      <Text tone="secondary">{label}</Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text variant="bodyStrong" style={{ flexShrink: 1 }} align="right">
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}

/** Mention de source et de fraîcheur (traçabilité visible). */
export function SourceNote({ source, at }: { source: string; at?: string | null }) {
  return (
    <Text
      variant="caption"
      tone="tertiary"
      align="center"
      style={{ marginTop: space.lg, marginBottom: space.sm }}
    >
      {source}
      {at ? ` · ${at}` : ''}
    </Text>
  );
}
