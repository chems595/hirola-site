/** « Cuisiner » : je coche ce que j'ai, l'app me dit ce que je peux préparer. */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { INGREDIENTS } from '@/data/ingredients';
import { RECIPES } from '@/data/recipes';
import type { IngredientCategory } from '@/data/types';
import { useT } from '@/i18n';
import type { Key } from '@/i18n/strings';
import { matchRecipes, normalize, tr } from '@/logic/recipes';
import { useApp } from '@/state/store';
import { Chip, Header, Press, PrimaryButton, SearchBox, T } from '@/ui/kit';
import { radius, space, useTheme } from '@/ui/theme';

const CATS: { cat: IngredientCategory; key: Key }[] = [
  { cat: 'veg', key: 'catVeg' },
  { cat: 'protein', key: 'catProtein' },
  { cat: 'dairy', key: 'catDairy' },
  { cat: 'pantry', key: 'catPantry' },
  { cat: 'spice', key: 'catSpice' },
];

export default function Cook() {
  const c = useTheme();
  const { t, lang } = useT();
  const pantry = useApp((s) => s.pantry);
  const toggle = useApp((s) => s.togglePantry);
  const clear = useApp((s) => s.clearPantry);
  const [q, setQ] = useState('');
  const have = useMemo(() => new Set(pantry), [pantry]);
  const ready = useMemo(
    () => matchRecipes(RECIPES, have).filter((m) => m.missing.length === 0).length,
    [have],
  );
  const nq = normalize(q);
  const visible = INGREDIENTS.filter(
    (i) => !nq || i.name.some((n) => normalize(n).includes(nq)),
  ).sort((a, b) => tr(a.name, lang).localeCompare(tr(b.name, lang), lang));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 140 }}
        keyboardShouldPersistTaps="handled"
      >
        <Header title={t('cookTitle')} subtitle={t('cookHint')} />
        <View style={{ paddingHorizontal: space.lg, gap: space.lg }}>
          <SearchBox value={q} onChange={setQ} placeholder={t('searchIngredient')} />
          {CATS.map(({ cat, key }) => {
            const items = visible.filter((i) => i.cat === cat);
            if (!items.length) return null;
            return (
              <View key={cat} style={{ gap: space.sm }}>
                <T
                  size={13}
                  weight="700"
                  color={c.textSecondary}
                  style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
                >
                  {t(key)}
                </T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                  {items.map((i) => (
                    <Chip
                      key={i.id}
                      emoji={i.emoji}
                      label={tr(i.name, lang)}
                      selected={have.has(i.id)}
                      onPress={() => toggle(i.id)}
                    />
                  ))}
                </View>
              </View>
            );
          })}
          <T size={13} color={c.textTertiary}>
            {t('basicsHint')}
          </T>
        </View>
      </ScrollView>

      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          padding: space.lg,
          backgroundColor: c.bg,
          borderTopWidth: 1,
          borderTopColor: c.border,
          gap: space.sm,
        }}
      >
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <T size={14} color={c.textSecondary}>
            {t('selected', { count: pantry.length })}
            {pantry.length ? ` · ${t('readyCount', { count: ready })}` : ''}
          </T>
          {pantry.length ? (
            <Press onPress={clear} hitSlop={8} style={{ padding: 4, borderRadius: radius.sm }}>
              <T size={14} weight="600" color={c.accent}>
                {t('clear')}
              </T>
            </Press>
          ) : null}
        </View>
        <PrimaryButton
          label={t('seeRecipes')}
          icon="restaurant"
          disabled={!pantry.length}
          onPress={() => router.push('/results')}
        />
      </View>
    </View>
  );
}
