/** Fiche recette : portions ajustables, ingrédients disponibles ou manquants, étapes minutées. */
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BASICS, INGREDIENT_BY_ID } from '@/data/ingredients';
import { RECIPE_BY_ID } from '@/data/recipes';
import { useT } from '@/i18n';
import type { Key } from '@/i18n/strings';
import { formatQty, scaleQty, tr } from '@/logic/recipes';
import { useApp } from '@/state/store';
import { Empty, Press, PrimaryButton, T, tap } from '@/ui/kit';
import { StepTimer } from '@/ui/StepTimer';
import { radius, space, useTheme } from '@/ui/theme';

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = RECIPE_BY_ID.get(String(id));
  const c = useTheme();
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const pantry = useApp((s) => s.pantry);
  const fav = useApp((s) => (recipe ? s.favorites.includes(recipe.id) : false));
  const toggleFavorite = useApp((s) => s.toggleFavorite);
  const addToShopping = useApp((s) => s.addToShopping);
  const markCooked = useApp((s) => s.markCooked);
  const [servings, setServings] = useState(recipe?.servings ?? 2);
  const [notice, setNotice] = useState<string | null>(null);

  if (!recipe) return <Empty icon="alert-circle-outline" text={t('notFound')} />;

  const have = new Set(pantry);
  const missing = recipe.ingredients.filter((i) => !i.optional && !have.has(i.id)).map((i) => i.id);
  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2500);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl * 2 }}>
        {/* En-tête coloré */}
        <View
          style={{
            backgroundColor: recipe.color,
            paddingTop: insets.top + space.md,
            paddingBottom: space.xl,
            paddingHorizontal: space.lg,
            borderBottomLeftRadius: radius.lg * 1.5,
            borderBottomRightRadius: radius.lg * 1.5,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Press
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              accessibilityLabel={t('back')}
              style={{ backgroundColor: '#FFFFFFCC', borderRadius: radius.pill, padding: 6 }}
            >
              <Ionicons
                name={lang === 'ar' ? 'chevron-forward' : 'chevron-back'}
                size={22}
                color="#211A16"
              />
            </Press>
            <Press
              onPress={() => {
                tap();
                toggleFavorite(recipe.id);
              }}
              accessibilityLabel={fav ? t('unfavorite') : t('favorite')}
              style={{ backgroundColor: '#FFFFFFCC', borderRadius: radius.pill, padding: 6 }}
            >
              <Ionicons
                name={fav ? 'heart' : 'heart-outline'}
                size={22}
                color={fav ? '#D9472B' : '#211A16'}
              />
            </Press>
          </View>
          <T size={72} style={{ textAlign: 'center', lineHeight: 90 }}>
            {recipe.emoji}
          </T>
          <T size={26} weight="800" color="#211A16" style={{ textAlign: 'center' }}>
            {tr(recipe.title, lang)}
          </T>
          <T size={14} weight="600" color="#211A16CC" style={{ textAlign: 'center', marginTop: 4 }}>
            {t(`cuisine_${recipe.cuisine}` as Key)} · {t('minutes', { count: recipe.minutes })} ·{' '}
            {t(`difficulty${recipe.difficulty}` as Key)}
          </T>
        </View>

        <View style={{ padding: space.lg, gap: space.lg }}>
          {/* Allergènes et porc : information honnête et visible */}
          <View
            style={{
              backgroundColor: c.warnSoft,
              borderRadius: radius.md,
              padding: space.md,
              gap: 4,
            }}
          >
            <T size={14} weight="700" color={c.warn}>
              {t('allergens')} :{' '}
              {recipe.allergens.length
                ? recipe.allergens.map((a) => t(`allergen_${a}` as Key)).join(', ')
                : t('noAllergen')}
            </T>
            {recipe.tags.includes('pork') ? (
              <T size={14} weight="700" color={c.warn}>
                {t('containsPork')}
              </T>
            ) : null}
            <T size={12} color={c.textSecondary}>
              {t('allergenNote')}
            </T>
          </View>

          {/* Portions */}
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <T size={20} weight="800">
              {t('ingredients')}
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <T size={14} color={c.textSecondary}>
                {t('servings')}
              </T>
              <Stepper
                icon="remove"
                label={`${t('servings')} −`}
                onPress={() => setServings((v) => Math.max(1, v - 1))}
              />
              <T size={18} weight="800">
                {servings}
              </T>
              <Stepper
                icon="add"
                label={`${t('servings')} +`}
                onPress={() => setServings((v) => Math.min(12, v + 1))}
              />
            </View>
          </View>

          <View
            style={{
              backgroundColor: c.surface,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: c.border,
            }}
          >
            {recipe.ingredients.map((ri, idx) => {
              const ing = INGREDIENT_BY_ID.get(ri.id);
              const q = scaleQty(ri.qty, recipe.servings, servings, ri.unit);
              const f = q === null ? null : formatQty(q, ri.unit, lang);
              const ok = have.has(ri.id);
              return (
                <View
                  key={ri.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md,
                    padding: space.md,
                    borderTopWidth: idx ? 1 : 0,
                    borderTopColor: c.border,
                  }}
                >
                  <T size={20}>{ing?.emoji ?? '•'}</T>
                  <View style={{ flex: 1 }}>
                    <T size={15} weight="600">
                      {ing ? tr(ing.name, lang) : ri.id}
                      {ri.optional ? ` (${t('optional')})` : ''}
                    </T>
                    <T size={13} color={c.textSecondary}>
                      {f ? `${f.value} ${t(`unit_${f.unit}` as Key)}`.trim() : t('toTaste')}
                    </T>
                  </View>
                  {ok ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={c.green}
                      accessibilityLabel={t('youHave')}
                    />
                  ) : null}
                </View>
              );
            })}
            <View style={{ padding: space.md, borderTopWidth: 1, borderTopColor: c.border }}>
              <T size={13} color={c.textTertiary}>
                + {tr(BASICS.name, lang)}
              </T>
            </View>
          </View>

          <PrimaryButton
            icon="cart-outline"
            label={missing.length ? t('addMissing') : t('addAll')}
            onPress={() => {
              addToShopping(
                missing.length ? missing : recipe.ingredients.map((i) => i.id),
                recipe.id,
              );
              flash(t('added'));
            }}
          />

          {/* Étapes */}
          <T size={20} weight="800">
            {t('steps')}
          </T>
          {recipe.steps.map((s, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: space.md }}>
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: c.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <T size={14} weight="800" color={c.onAccent}>
                  {i + 1}
                </T>
              </View>
              <View style={{ flex: 1, gap: space.sm }}>
                <T size={16} style={{ lineHeight: 24 }}>
                  {tr(s.text, lang)}
                </T>
                {s.min ? <StepTimer minutes={s.min} /> : null}
              </View>
            </View>
          ))}

          <PrimaryButton
            tone="green"
            icon="checkmark-done"
            label={t('cooked')}
            onPress={() => {
              markCooked(recipe.id);
              flash(t('cookedDone'));
            }}
          />
        </View>
      </ScrollView>

      {notice ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: space.lg,
            right: space.lg,
            bottom: insets.bottom + space.lg,
            backgroundColor: c.text,
            borderRadius: radius.md,
            padding: space.md,
          }}
        >
          <T weight="700" color={c.bg} style={{ textAlign: 'center' }}>
            {notice}
          </T>
        </View>
      ) : null}
    </View>
  );
}

function Stepper({
  icon,
  label,
  onPress,
}: {
  icon: 'add' | 'remove';
  label: string;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Press
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityLabel={label}
      style={{
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: c.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={18} color={c.text} />
    </Press>
  );
}
