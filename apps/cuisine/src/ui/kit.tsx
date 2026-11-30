import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Recipe, RecipeIngredient } from '@/data/types';
import { INGREDIENT_BY_ID } from '@/data/ingredients';
import { useT } from '@/i18n';
import type { Key } from '@/i18n/strings';
import { tr } from '@/logic/recipes';
import { useApp } from '@/state/store';
import { radius, space, useTheme } from './theme';

export const tap = (): void => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => undefined);
};

export function Press({ style, ...p }: PressableProps & { style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      {...p}
      style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }, style]}
      accessibilityRole={p.accessibilityRole ?? 'button'}
    />
  );
}

export function T({
  children,
  size = 15,
  weight = '400',
  color,
  style,
  lines,
}: {
  children: ReactNode;
  size?: number;
  weight?: '400' | '500' | '600' | '700' | '800';
  color?: string;
  style?: StyleProp<TextStyle>;
  lines?: number;
}) {
  const c = useTheme();
  return (
    <Text
      numberOfLines={lines}
      style={[
        { fontSize: size, fontWeight: weight, color: color ?? c.text, lineHeight: size * 1.35 },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** En-tête d'écran avec titre et bouton réglages. */
export function Header({
  title,
  subtitle,
  back,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
}) {
  const c = useTheme();
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top + space.md,
        paddingHorizontal: space.lg,
        paddingBottom: space.md,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        {back ? (
          <Press onPress={() => router.back()} accessibilityLabel={t('back')} hitSlop={10}>
            <Ionicons
              name={lang === 'ar' ? 'chevron-forward' : 'chevron-back'}
              size={26}
              color={c.text}
            />
          </Press>
        ) : null}
        <T size={28} weight="800" style={{ flex: 1 }}>
          {title}
        </T>
        {!back ? (
          <Press
            onPress={() => router.push('/settings')}
            accessibilityLabel={t('settings')}
            hitSlop={10}
          >
            <Ionicons name="settings-outline" size={22} color={c.textSecondary} />
          </Press>
        ) : null}
      </View>
      {subtitle ? (
        <T color={c.textSecondary} style={{ marginTop: space.xs }}>
          {subtitle}
        </T>
      ) : null}
    </View>
  );
}

export function Chip({
  label,
  emoji,
  selected,
  onPress,
}: {
  label: string;
  emoji?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Press
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: space.md,
        paddingVertical: 8,
        borderRadius: radius.pill,
        borderWidth: 1.5,
        borderColor: selected ? c.accent : c.border,
        backgroundColor: selected ? c.accentSoft : c.surface,
      }}
    >
      {emoji ? <Text style={{ fontSize: 16 }}>{emoji}</Text> : null}
      <T size={14} weight={selected ? '700' : '500'} color={selected ? c.accent : c.text}>
        {label}
      </T>
      {selected ? <Ionicons name="checkmark" size={14} color={c.accent} /> : null}
    </Press>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const c = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        backgroundColor: c.surface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: c.border,
        paddingHorizontal: space.md,
      }}
    >
      <Ionicons name="search" size={18} color={c.textTertiary} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.textTertiary}
        accessibilityLabel={placeholder}
        autoCorrect={false}
        style={{ flex: 1, color: c.text, fontSize: 16, paddingVertical: 11 }}
      />
      {value ? (
        <Press onPress={() => onChange('')} hitSlop={8}>
          <Ionicons name="close-circle" size={18} color={c.textTertiary} />
        </Press>
      ) : null}
    </View>
  );
}

export function Empty({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const c = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: space.xxl, gap: space.md }}>
      <Ionicons name={icon} size={40} color={c.textTertiary} />
      <T color={c.textSecondary} style={{ textAlign: 'center' }}>
        {text}
      </T>
    </View>
  );
}

export function Thumb({ recipe, size = 64 }: { recipe: Recipe; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        backgroundColor: recipe.color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontSize: size * 0.52 }}>{recipe.emoji}</Text>
    </View>
  );
}

/** Carte de recette ; `missing` affiché quand on vient de la recherche par ingrédients. */
export function RecipeCard({ recipe, missing }: { recipe: Recipe; missing?: RecipeIngredient[] }) {
  const c = useTheme();
  const { t, lang } = useT();
  const fav = useApp((s) => s.favorites.includes(recipe.id));
  const toggleFavorite = useApp((s) => s.toggleFavorite);
  const title = tr(recipe.title, lang);
  return (
    <Press
      onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })}
      accessibilityLabel={title}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        padding: space.md,
        backgroundColor: c.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: c.border,
      }}
    >
      <Thumb recipe={recipe} />
      <View style={{ flex: 1, gap: 3 }}>
        <T size={16} weight="700" lines={2}>
          {title}
        </T>
        <T size={13} color={c.textSecondary} lines={1}>
          {t(`cuisine_${recipe.cuisine}` as Key)} · {t('minutes', { count: recipe.minutes })} ·{' '}
          {t(`difficulty${recipe.difficulty}` as Key)}
        </T>
        {missing ? (
          missing.length === 0 ? (
            <T size={13} weight="700" color={c.green}>
              ✓ {t('ready')}
            </T>
          ) : (
            <T size={13} color={c.warn} lines={2}>
              {t('missingN', {
                list: missing
                  .map((m) => {
                    const ing = INGREDIENT_BY_ID.get(m.id);
                    return ing ? tr(ing.name, lang) : m.id;
                  })
                  .join(', '),
              })}
            </T>
          )
        ) : null}
      </View>
      <Press
        onPress={() => {
          tap();
          toggleFavorite(recipe.id);
        }}
        hitSlop={10}
        accessibilityLabel={fav ? t('unfavorite') : t('favorite')}
      >
        <Ionicons
          name={fav ? 'heart' : 'heart-outline'}
          size={22}
          color={fav ? c.accent : c.textTertiary}
        />
      </Press>
    </Press>
  );
}

export function PrimaryButton({
  label,
  onPress,
  icon,
  disabled,
  tone = 'accent',
}: {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  tone?: 'accent' | 'green';
}) {
  const c = useTheme();
  const bg = tone === 'green' ? c.green : c.accent;
  return (
    <Press
      onPress={() => {
        tap();
        onPress();
      }}
      disabled={disabled}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.sm,
        backgroundColor: disabled ? c.border : bg,
        borderRadius: radius.pill,
        paddingVertical: 14,
        paddingHorizontal: space.xl,
      }}
    >
      {icon ? <Ionicons name={icon} size={18} color={c.onAccent} /> : null}
      <T size={16} weight="700" color={c.onAccent}>
        {label}
      </T>
    </Press>
  );
}
