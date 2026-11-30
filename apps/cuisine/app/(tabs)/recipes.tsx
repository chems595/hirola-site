/** Toutes les recettes : recherche, filtres par cuisine, temps et régime. */
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { INGREDIENT_BY_ID } from '@/data/ingredients';
import { RECIPES } from '@/data/recipes';
import type { Cuisine } from '@/data/types';
import { useT } from '@/i18n';
import type { Key } from '@/i18n/strings';
import { normalize, tr } from '@/logic/recipes';
import { Chip, Empty, Header, RecipeCard, SearchBox } from '@/ui/kit';
import { space } from '@/ui/theme';

const CUISINES = [...new Set(RECIPES.map((r) => r.cuisine))] as Cuisine[];

export default function Recipes() {
  const { t, lang } = useT();
  const [q, setQ] = useState('');
  const [cuisine, setCuisine] = useState<Cuisine | null>(null);
  const [quick, setQuick] = useState(false);
  const [veg, setVeg] = useState(false);
  const [noPork, setNoPork] = useState(false);

  const list = useMemo(() => {
    const nq = normalize(q);
    return RECIPES.filter(
      (r) =>
        (!cuisine || r.cuisine === cuisine) &&
        (!quick || r.minutes <= 30) &&
        (!veg || r.tags.includes('vegetarian')) &&
        (!noPork || !r.tags.includes('pork')) &&
        (!nq ||
          r.title.some((x) => normalize(x).includes(nq)) ||
          r.ingredients.some((i) =>
            INGREDIENT_BY_ID.get(i.id)?.name.some((n) => normalize(n).includes(nq)),
          )),
    ).sort((a, b) => tr(a.title, lang).localeCompare(tr(b.title, lang), lang));
  }, [q, cuisine, quick, veg, noPork, lang]);

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.md }}>
      <Header title={t('recipesTitle')} />
      <View style={{ paddingHorizontal: space.lg }}>
        <SearchBox value={q} onChange={setQ} placeholder={t('searchRecipe')} />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}
      >
        <Chip label={t('quick')} emoji="⏱️" selected={quick} onPress={() => setQuick((v) => !v)} />
        <Chip label={t('vegetarian')} emoji="🥕" selected={veg} onPress={() => setVeg((v) => !v)} />
        <Chip
          label={t('noPork')}
          emoji="🚫"
          selected={noPork}
          onPress={() => setNoPork((v) => !v)}
        />
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}
      >
        <Chip label={t('all')} selected={cuisine === null} onPress={() => setCuisine(null)} />
        {CUISINES.map((cu) => (
          <Chip
            key={cu}
            label={t(`cuisine_${cu}` as Key)}
            selected={cuisine === cu}
            onPress={() => setCuisine(cuisine === cu ? null : cu)}
          />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <FlatList
      data={list}
      keyExtractor={(r) => r.id}
      ListHeaderComponent={header}
      contentContainerStyle={{ paddingBottom: space.xxl }}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      renderItem={({ item }) => (
        <View style={{ paddingHorizontal: space.lg }}>
          <RecipeCard recipe={item} />
        </View>
      )}
      ListEmptyComponent={<Empty icon="search-outline" text={t('noResult')} />}
    />
  );
}
