import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSearch } from '@/api/queries';
import { SectionTitle } from '@/components/ui/Card';
import { Crest } from '@/components/ui/Crest';
import { Press } from '@/components/ui/Pressable';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** Recherche universelle (équipes, compétitions, joueurs) avec anti-rebond. */
export default function SearchScreen() {
  const c = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(id);
  }, [text]);
  const res = useSearch(q);
  const data = res.data?.data;

  const Row = ({
    label,
    sub,
    code,
    color,
    round,
    onPress,
  }: {
    label: string;
    sub?: string;
    code?: string | null;
    color?: string | null;
    round?: boolean;
    onPress: () => void;
  }) => (
    <Press
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        padding: space.md,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
      }}
    >
      <Crest name={label} code={code} color={color} size={28} shape={round ? 'round' : 'shield'} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {label}
        </Text>
        {sub ? (
          <Text variant="caption" tone="tertiary" numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={c.textTertiary} />
    </Press>
  );
  const empty = data && !data.teams.length && !data.competitions.length && !data.players.length;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + space.md }}>
      <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
        <Text variant="title">{t('tabs.search')}</Text>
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
          <Ionicons name="search" size={18} color={c.textTertiary} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('search.placeholder')}
            placeholderTextColor={c.textTertiary}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            style={{ flex: 1, color: c.text, paddingVertical: 12, fontSize: 16 }}
            accessibilityLabel={t('search.placeholder')}
          />
          {res.isFetching ? (
            <ActivityIndicator color={c.accent} />
          ) : text ? (
            <Press onPress={() => setText('')} accessibilityLabel={t('common.close')}>
              <Ionicons name="close-circle" size={18} color={c.textTertiary} />
            </Press>
          ) : null}
        </View>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl }}
      >
        {q.length < 2 ? (
          <Text tone="tertiary" align="center" style={{ marginTop: space.xl }}>
            {t('search.hint')}
          </Text>
        ) : null}
        {res.isError && !data ? (
          <ErrorState error={res.error} onRetry={() => void res.refetch()} />
        ) : null}
        {empty ? <EmptyState icon="search-outline" title={t('search.noResults', { q })} /> : null}
        {data?.teams.length ? (
          <>
            <SectionTitle>{t('search.teams')}</SectionTitle>
            <View
              style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}
            >
              {data.teams.map((x) => (
                <Row
                  key={x.id}
                  label={x.name}
                  sub={x.country.name}
                  code={x.code}
                  color={x.color}
                  onPress={() => router.push({ pathname: '/team/[id]', params: { id: x.id } })}
                />
              ))}
            </View>
          </>
        ) : null}
        {data?.competitions.length ? (
          <>
            <SectionTitle>{t('search.competitions')}</SectionTitle>
            <View
              style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}
            >
              {data.competitions.map((x) => (
                <Row
                  key={x.id}
                  label={x.name}
                  sub={x.country.name}
                  code={x.shortName?.slice(0, 3)}
                  round
                  onPress={() =>
                    router.push({ pathname: '/competition/[id]', params: { id: x.id } })
                  }
                />
              ))}
            </View>
          </>
        ) : null}
        {data?.players.length ? (
          <>
            <SectionTitle>{t('search.players')}</SectionTitle>
            <View
              style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}
            >
              {data.players.map((x) => (
                <Row
                  key={x.id}
                  label={x.name}
                  sub={[x.position ? t(`positions.${x.position}`) : null, x.currentTeam?.name]
                    .filter(Boolean)
                    .join(' · ')}
                  round
                  onPress={() => router.push({ pathname: '/player/[id]', params: { id: x.id } })}
                />
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}
