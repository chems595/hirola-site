/** Recettes classées selon les ingrédients cochés. */
import { useMemo } from 'react';
import { FlatList, View } from 'react-native';
import { RECIPES } from '@/data/recipes';
import { useT } from '@/i18n';
import { matchRecipes } from '@/logic/recipes';
import { useApp } from '@/state/store';
import { Empty, Header, RecipeCard } from '@/ui/kit';
import { space } from '@/ui/theme';

export default function Results() {
  const { t } = useT();
  const pantry = useApp((s) => s.pantry);
  const matches = useMemo(() => matchRecipes(RECIPES, new Set(pantry)), [pantry]);
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={matches}
        keyExtractor={(m) => m.recipe.id}
        ListHeaderComponent={<Header back title={t('resultsTitle')} />}
        contentContainerStyle={{ paddingBottom: space.xxl }}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: space.lg }}>
            <RecipeCard recipe={item.recipe} missing={item.missing} />
          </View>
        )}
        ListEmptyComponent={
          <Empty icon="basket-outline" text={pantry.length ? t('noMatch') : t('pickFirst')} />
        }
      />
    </View>
  );
}
