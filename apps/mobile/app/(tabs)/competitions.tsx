import type { CompetitionSummary } from '@pf/domain';
import { normalizeText } from '@pf/domain';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCompetitions } from '@/api/queries';
import { Crest } from '@/components/ui/Crest';
import { DataBanner } from '@/components/ui/DataBanner';
import { FavoriteButton } from '@/components/ui/FavoriteButton';
import { Press } from '@/components/ui/Pressable';
import { MatchListSkeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useFavorites } from '@/state/favorites';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** Toutes les compétitions disponibles, par pays — l'architecture n'est pas limitée au « Big 5 ». */
export default function CompetitionsScreen() {
  const c = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const q = useCompetitions();
  const [filter, setFilter] = useState('');
  const favs = useFavorites((s) => s.items);

  const sections = useMemo(() => {
    const list = (q.data?.data ?? []).filter(
      (x) =>
        !filter ||
        normalizeText(`${x.competition.name} ${x.competition.country.name}`).includes(
          normalizeText(filter),
        ),
    );
    const favIds = new Set(favs.filter((f) => f.kind === 'competition').map((f) => f.id));
    const byCountry = new Map<string, CompetitionSummary[]>();
    const pinned = list.filter((x) => favIds.has(x.competition.id));
    for (const x of list) {
      const k = x.competition.country.name;
      byCountry.set(k, [...(byCountry.get(k) ?? []), x]);
    }
    const countries = [...byCountry.entries()].sort(
      (a, b) =>
        Math.min(...a[1].map((x) => x.competition.tier)) -
          Math.min(...b[1].map((x) => x.competition.tier)) || a[0].localeCompare(b[0]),
    );
    return [
      ...(pinned.length ? [{ title: t('tabs.favorites'), data: pinned }] : []),
      ...countries.map(([title, data]) => ({ title, data })),
    ];
  }, [q.data, filter, favs, t]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, gap: space.md }}>
        <Text variant="title">{t('tabs.competitions')}</Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            backgroundColor: c.surface,
            borderRadius: radius.md,
            paddingHorizontal: space.md,
            borderWidth: 1,
            borderColor: c.border,
          }}
        >
          <Ionicons name="search" size={16} color={c.textTertiary} />
          <TextInput
            value={filter}
            onChangeText={setFilter}
            placeholder={t('home.filterPlaceholder')}
            placeholderTextColor={c.textTertiary}
            style={{ flex: 1, color: c.text, paddingVertical: 10, fontSize: 15 }}
            accessibilityLabel={t('home.filterPlaceholder')}
          />
        </View>
      </View>
      <DataBanner meta={q.data?.meta} showDemo={false} />
      {q.isPending ? (
        <MatchListSkeleton groups={3} />
      ) : q.isError && !q.data ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(x, i) => `${x.competition.id}${i}`}
          contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl }}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <Text
              variant="micro"
              tone="tertiary"
              style={{ textTransform: 'uppercase', marginTop: space.lg, marginBottom: space.sm }}
            >
              {section.title}
            </Text>
          )}
          renderItem={({ item, index, section }) => (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: c.surface,
                paddingRight: space.md,
                borderTopLeftRadius: index === 0 ? radius.lg : 0,
                borderTopRightRadius: index === 0 ? radius.lg : 0,
                borderBottomLeftRadius: index === section.data.length - 1 ? radius.lg : 0,
                borderBottomRightRadius: index === section.data.length - 1 ? radius.lg : 0,
                borderBottomWidth: index === section.data.length - 1 ? 0 : 1,
                borderBottomColor: c.border,
                overflow: 'hidden',
              }}
            >
              <Press
                onPress={() =>
                  router.push({
                    pathname: '/competition/[id]',
                    params: { id: item.competition.id },
                  })
                }
                accessibilityLabel={item.competition.name}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                  paddingHorizontal: space.md,
                  paddingVertical: space.md,
                }}
              >
                <Crest
                  name={item.competition.name}
                  logoUrl={item.competition.logoUrl}
                  code={item.competition.shortName?.slice(0, 3)}
                  size={30}
                  shape="round"
                />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {item.competition.name}
                  </Text>
                  <Text variant="caption" tone="tertiary">
                    {item.competition.currentSeason
                      ? t('competition.season', { season: item.competition.currentSeason.label })
                      : item.competition.country.name}
                    {item.competition.gender === 'women' ? ` · ${t('competition.women')}` : ''}
                  </Text>
                </View>
              </Press>
              <FavoriteButton
                item={{
                  kind: 'competition',
                  id: item.competition.id,
                  label: item.competition.name,
                  subtitle: item.competition.country.name,
                }}
                size={20}
              />
            </View>
          )}
        />
      )}
    </View>
  );
}
