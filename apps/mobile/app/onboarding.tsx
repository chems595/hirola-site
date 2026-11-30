/**
 * Premier lancement : choix des compétitions puis des équipes suivies (≈ 30 s, toujours passable).
 * Personnalise l'accueil, les notifications et le résumé du matin. Aucune donnée envoyée.
 */
import type { CompetitionSummary, StandingRow } from '@pf/domain';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCompetition, useCompetitions } from '@/api/queries';
import { BrandMark } from '@/components/icons/SportIcons';
import { Crest } from '@/components/ui/Crest';
import { Press } from '@/components/ui/Pressable';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useFavorites } from '@/state/favorites';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

function SelectTile({
  label,
  sub,
  selected,
  onPress,
  children,
}: {
  label: string;
  sub?: string;
  selected: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const c = useTheme();
  return (
    <Press
      onPress={onPress}
      haptic
      highlight={false}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={{
        width: '48%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        padding: space.md,
        borderRadius: radius.lg,
        backgroundColor: selected ? c.accentSoft : c.surface,
        borderWidth: 2,
        borderColor: selected ? c.accentFill : 'transparent',
      }}
    >
      {children}
      <View style={{ flex: 1 }}>
        <Text variant="label" numberOfLines={2}>
          {label}
        </Text>
        {sub ? (
          <Text variant="caption" tone="tertiary" numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
    </Press>
  );
}

function TeamsOf({
  competitionId,
  picked,
  toggle,
}: {
  competitionId: string;
  picked: Set<string>;
  toggle: (r: StandingRow) => void;
}) {
  const q = useCompetition(competitionId);
  const rows = q.data?.data.standings?.groups.flatMap((g) => g.rows) ?? [];
  if (q.isPending) return <Skeleton height={120} />;
  if (!rows.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="micro" tone="tertiary" style={{ textTransform: 'uppercase' }}>
        {q.data?.data.competition.name}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: space.sm,
          justifyContent: 'space-between',
        }}
      >
        {rows.map((r) => (
          <SelectTile
            key={r.team.id}
            label={r.team.name}
            selected={picked.has(r.team.id)}
            onPress={() => toggle(r)}
          >
            <Crest
              name={r.team.name}
              code={r.team.code}
              color={r.team.color}
              logoUrl={r.team.logoUrl}
              size={26}
            />
          </SelectTile>
        ))}
      </View>
    </View>
  );
}

export default function Onboarding() {
  const c = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const comps = useCompetitions();
  const favorites = useFavorites();
  const setOnboarded = useSettings((s) => s.setOnboarded);
  const [step, setStep] = useState<0 | 1>(0);
  const [pickedComps, setPickedComps] = useState<Map<string, CompetitionSummary>>(new Map());
  const [pickedTeams, setPickedTeams] = useState<Map<string, StandingRow>>(new Map());
  const list = useMemo(
    () => (comps.data?.data ?? []).filter((x) => x.competition.type !== 'friendly').slice(0, 24),
    [comps.data],
  );

  const finish = () => {
    for (const x of pickedComps.values())
      if (!favorites.has('competition', x.competition.id))
        favorites.toggle({
          kind: 'competition',
          id: x.competition.id,
          label: x.competition.name,
          subtitle: x.competition.country.name,
        });
    for (const r of pickedTeams.values())
      if (!favorites.has('team', r.team.id))
        favorites.toggle({
          kind: 'team',
          id: r.team.id,
          label: r.team.name,
          color: r.team.color,
          code: r.team.code,
        });
    setOnboarded(true);
    router.replace('/');
  };
  const skip = () => {
    setOnboarded(true);
    router.replace('/');
  };
  const withStandings = [...pickedComps.values()]
    .filter((x) => x.coverage?.standings !== false && x.competition.type === 'league')
    .slice(0, 3);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + space.md }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: space.lg,
          gap: space.md,
        }}
      >
        <BrandMark
          size={34}
          color={c.scheme === 'dark' ? c.surfaceHigh : c.text}
          accent={c.accentFill}
        />
        <View style={{ flex: 1 }}>
          <Text variant="title">{t('onboarding.welcome')}</Text>
        </View>
        <Press onPress={skip} highlight={false} accessibilityLabel={t('onboarding.skip')}>
          <Text variant="label" tone="secondary">
            {t('onboarding.skip')}
          </Text>
        </Press>
      </View>
      <Text tone="secondary" style={{ paddingHorizontal: space.lg, marginTop: space.sm }}>
        {t('onboarding.intro')}
      </Text>
      <Text variant="heading" style={{ paddingHorizontal: space.lg, marginTop: space.lg }}>
        {step === 0 ? t('onboarding.stepCompetitions') : t('onboarding.stepTeams')}
      </Text>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 120 }}>
        {step === 0 ? (
          comps.isPending ? (
            <Skeleton height={240} />
          ) : (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: space.sm,
                justifyContent: 'space-between',
              }}
            >
              {list.map((x) => (
                <SelectTile
                  key={x.competition.id}
                  label={x.competition.name}
                  sub={x.competition.country.name}
                  selected={pickedComps.has(x.competition.id)}
                  onPress={() =>
                    setPickedComps((m) => {
                      const n = new Map(m);
                      if (n.has(x.competition.id)) n.delete(x.competition.id);
                      else n.set(x.competition.id, x);
                      return n;
                    })
                  }
                >
                  <Crest
                    name={x.competition.name}
                    code={x.competition.shortName?.slice(0, 3)}
                    logoUrl={x.competition.logoUrl}
                    shape="round"
                    size={26}
                  />
                </SelectTile>
              ))}
            </View>
          )
        ) : withStandings.length ? (
          withStandings.map((x) => (
            <TeamsOf
              key={x.competition.id}
              competitionId={x.competition.id}
              picked={new Set(pickedTeams.keys())}
              toggle={(r) =>
                setPickedTeams((m) => {
                  const n = new Map(m);
                  if (n.has(r.team.id)) n.delete(r.team.id);
                  else n.set(r.team.id, r);
                  return n;
                })
              }
            />
          ))
        ) : (
          <Text tone="secondary">{t('onboarding.noTeams')}</Text>
        )}
      </ScrollView>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          padding: space.lg,
          paddingBottom: insets.bottom + space.lg,
          backgroundColor: c.bg,
          borderTopWidth: 1,
          borderTopColor: c.border,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
        }}
      >
        <Text variant="label" tone="secondary" style={{ flex: 1 }}>
          {t('onboarding.selected', { count: step === 0 ? pickedComps.size : pickedTeams.size })}
        </Text>
        <Press
          onPress={() => (step === 0 ? setStep(1) : finish())}
          haptic
          style={{
            backgroundColor: c.accentFill,
            borderRadius: radius.pill,
            paddingHorizontal: space.xl,
            paddingVertical: space.md,
          }}
        >
          <Text variant="bodyStrong" tone="onAccent">
            {step === 0 ? t('onboarding.next') : t('onboarding.done')}
          </Text>
        </Press>
      </View>
    </View>
  );
}
