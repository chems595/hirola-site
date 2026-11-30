/** Liste de courses alimentée depuis les recettes ; les articles cochés peuvent être retirés. */
import { Ionicons } from '@expo/vector-icons';
import { FlatList, View } from 'react-native';
import { INGREDIENT_BY_ID } from '@/data/ingredients';
import { RECIPE_BY_ID } from '@/data/recipes';
import { useT } from '@/i18n';
import { tr } from '@/logic/recipes';
import { useApp } from '@/state/store';
import { Empty, Header, Press, T, tap } from '@/ui/kit';
import { radius, space, useTheme } from '@/ui/theme';

export default function Shopping() {
  const c = useTheme();
  const { t, lang } = useT();
  const items = useApp((s) => s.shopping);
  const toggle = useApp((s) => s.toggleShopping);
  const removeChecked = useApp((s) => s.removeChecked);
  const clearAll = useApp((s) => s.clearShopping);
  const sorted = [...items].sort((a, b) => Number(a.checked) - Number(b.checked));

  return (
    <FlatList
      data={sorted}
      keyExtractor={(i) => i.ingredientId}
      ListHeaderComponent={<Header title={t('shoppingTitle')} />}
      contentContainerStyle={{ paddingBottom: space.xxl }}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      renderItem={({ item }) => {
        const ing = INGREDIENT_BY_ID.get(item.ingredientId);
        const recipes = item.recipeIds
          .map((id) => RECIPE_BY_ID.get(id))
          .filter((r) => !!r)
          .map((r) => tr(r!.title, lang));
        return (
          <Press
            onPress={() => {
              tap();
              toggle(item.ingredientId);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: item.checked }}
            style={{
              marginHorizontal: space.lg,
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              padding: space.md,
              borderRadius: radius.md,
              backgroundColor: c.surface,
              borderWidth: 1,
              borderColor: c.border,
              opacity: item.checked ? 0.55 : 1,
            }}
          >
            <Ionicons
              name={item.checked ? 'checkbox' : 'square-outline'}
              size={24}
              color={item.checked ? c.green : c.textTertiary}
            />
            <View style={{ flex: 1 }}>
              <T
                size={16}
                weight="600"
                style={{ textDecorationLine: item.checked ? 'line-through' : 'none' }}
              >
                {ing ? `${ing.emoji}  ${tr(ing.name, lang)}` : item.ingredientId}
              </T>
              {recipes.length ? (
                <T size={12} color={c.textTertiary} lines={1}>
                  {t('forRecipes', { list: recipes.join(', ') })}
                </T>
              ) : null}
            </View>
          </Press>
        );
      }}
      ListEmptyComponent={<Empty icon="cart-outline" text={t('shoppingEmpty')} />}
      ListFooterComponent={
        items.length ? (
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'center',
              gap: space.xl,
              marginTop: space.xl,
            }}
          >
            <Press onPress={removeChecked} hitSlop={8}>
              <T weight="600" color={c.accent}>
                {t('clearChecked')}
              </T>
            </Press>
            <Press onPress={clearAll} hitSlop={8}>
              <T weight="600" color={c.textSecondary}>
                {t('clearAll')}
              </T>
            </Press>
          </View>
        ) : undefined
      }
    />
  );
}
