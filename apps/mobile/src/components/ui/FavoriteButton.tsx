import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import type { FavoriteItem } from '@/state/favorites';
import { useFavorites } from '@/state/favorites';
import { useTheme } from '@/theme/ThemeProvider';
import { StarIcon } from '../icons/SportIcons';
import { Press } from './Pressable';

export function FavoriteButton({
  item,
  size = 22,
}: {
  item: Omit<FavoriteItem, 'addedAt'>;
  size?: number;
}) {
  const { t } = useTranslation();
  const c = useTheme();
  const reduced = useReducedMotion();
  const active = useFavorites((s) => s.items.some((x) => x.kind === item.kind && x.id === item.id));
  const toggle = useFavorites((s) => s.toggle);
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Press
      haptic
      highlight={false}
      hitSlop={10}
      accessibilityLabel={active ? t('a11y.favoriteRemove') : t('a11y.favoriteAdd')}
      accessibilityState={{ selected: active }}
      onPress={() => {
        const on = toggle(item);
        if (on && !reduced)
          scale.set(withSequence(withSpring(1.35, { damping: 6, stiffness: 400 }), withSpring(1)));
      }}
      style={{ padding: 4 }}
    >
      <Animated.View style={anim}>
        <StarIcon size={size} color={active ? c.accent : c.textTertiary} filled={active} />
      </Animated.View>
    </Press>
  );
}
