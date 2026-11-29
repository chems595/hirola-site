import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { type as typeScale, type TypeVariant } from '@/theme/tokens';

export interface TextProps extends RNTextProps {
  variant?: TypeVariant;
  tone?:
    'primary' | 'secondary' | 'tertiary' | 'accent' | 'live' | 'danger' | 'warning' | 'onAccent';
  align?: TextStyle['textAlign'];
  tabular?: boolean;
}

export function Text({
  variant = 'body',
  tone = 'primary',
  align,
  tabular,
  style,
  ...rest
}: TextProps) {
  const c = useTheme();
  const color = {
    primary: c.text,
    secondary: c.textSecondary,
    tertiary: c.textTertiary,
    accent: c.accent,
    live: c.live,
    danger: c.danger,
    warning: c.warning,
    onAccent: c.textOnAccent,
  }[tone];
  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={1.6}
      style={[
        typeScale[variant],
        { color, textAlign: align },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
