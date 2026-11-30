/** Mercato de mes équipes : transferts OFFICIELS uniquement (jamais de rumeurs). */
import type { Transfer } from '@pf/domain';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { api } from '@/api/client';
import { kitFor, PlayerFigure } from '@/components/ui/PlayerFigure';
import { DataBanner } from '@/components/ui/DataBanner';
import { Press } from '@/components/ui/Pressable';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { MatchListSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { formatDate } from '@/lib/format';
import { useLocale } from '@/lib/useLocale';
import { useFavorites } from '@/state/favorites';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

export default function TransfersScreen() {
  const c = useTheme();
  const { t } = useTranslation();
  const { locale } = useLocale();
  const teamIds = useFavorites((s) =>
    s.items
      .filter((i) => i.kind === 'team')
      .map((i) => i.id)
      .slice(0, 10)
      .join(','),
  );
  const ids = new Set(teamIds.split(',').filter(Boolean));
  const q = useQuery({
    queryKey: ['transfers', teamIds],
    queryFn: () => api.get<Transfer[]>(`/v1/transfers?teamIds=${encodeURIComponent(teamIds)}`),
    enabled: teamIds.length > 0,
    staleTime: 30 * 60_000,
  });
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader title={t('transfers.title')} />
      <ScrollView
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl, gap: space.md }}
      >
        <Text variant="caption" tone="tertiary">
          {t('transfers.hint')}
        </Text>
        <DataBanner meta={q.data?.meta} />
        {!teamIds ? (
          <EmptyState icon="swap-horizontal-outline" title={t('transfers.empty')} />
        ) : q.isPending ? (
          <MatchListSkeleton groups={2} />
        ) : q.isError && !q.data ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : !q.data.data.length ? (
          <EmptyState icon="swap-horizontal-outline" title={t('transfers.none')} />
        ) : (
          <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}>
            {q.data.data.map((tr, i) => {
              const incoming = tr.to ? ids.has(tr.to.id) : false;
              const mine = incoming ? tr.to : tr.from;
              const other = incoming ? tr.from : tr.to;
              return (
                <Press
                  key={tr.id}
                  onPress={() =>
                    router.push({ pathname: '/player/[id]', params: { id: tr.player.id } })
                  }
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md,
                    padding: space.md,
                    borderBottomWidth: i === q.data.data.length - 1 ? 0 : 1,
                    borderBottomColor: c.border,
                  }}
                >
                  <PlayerFigure
                    kit={kitFor(tr.to ?? mine)}
                    size={30}
                    hideNumber
                    illustration={tr.player.illustration ?? null}
                    photoUrl={tr.player.photoUrl}
                    accessibilityLabel={tr.player.name}
                  />
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {tr.player.name}
                    </Text>
                    <Text variant="caption" tone="tertiary" numberOfLines={1}>
                      {incoming ? t('team.transferIn') : t('team.transferOut')} ·{' '}
                      {other?.name ?? t('common.notAvailable')} ·{' '}
                      {t(`team.transferKind.${tr.kind}`)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text variant="caption" tone="secondary">
                      {formatDate(tr.date, 'UTC', locale)}
                    </Text>
                    <Text variant="caption" tone="tertiary">
                      {tr.fee ? `${tr.fee.amount} ${tr.fee.currency}` : t('team.feeUndisclosed')}
                    </Text>
                  </View>
                </Press>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
