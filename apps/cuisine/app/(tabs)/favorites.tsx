/** Favoris et compteur de repas faits maison (pour donner envie de revenir). */
import { FlatList, View } from 'react-native';
import { RECIPE_BY_ID } from '@/data/recipes';
import type { Recipe } from '@/data/types';
import { useT } from '@/i18n';
import { cookedStats, useApp } from '@/state/store';
import { Empty, Header, RecipeCard, T } from '@/ui/kit';
import { radius, space, useTheme } from '@/ui/theme';

export default function Favorites() {
  const c = useTheme();
  const { t } = useT();
  const favorites = useApp((s) => s.favorites);
  const cooked = useApp((s) => s.cooked);
  const stats = cookedStats(cooked);
  const list = favorites.map((id) => RECIPE_BY_ID.get(id)).filter((r): r is Recipe => !!r);

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.md }}>
      <Header title={t('favoritesTitle')} />
      <View
        style={{
          marginHorizontal: space.lg,
          padding: space.lg,
          borderRadius: radius.lg,
          backgroundColor: c.greenSoft,
          gap: space.sm,
        }}
      >
        <T size={14} weight="700" color={c.green}>
          {t('statsTitle')}
        </T>
        <View style={{ flexDirection: 'row', gap: space.xl }}>
          {[
            [stats.week, t('statsWeek')],
            [stats.total, t('statsTotal')],
          ].map(([n, label]) => (
            <View key={String(label)}>
              <T size={30} weight="800" color={c.green}>
                {n}
              </T>
              <T size={13} color={c.textSecondary}>
                {label}
              </T>
            </View>
          ))}
        </View>
      </View>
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
      ListEmptyComponent={<Empty icon="heart-outline" text={t('favoritesEmpty')} />}
    />
  );
}
