/**
 * Écran Premium. Règles (MONETIZATION_STRATEGY.md §4) : uniquement des avantages RÉELLEMENT
 * disponibles ; prix TTC clairs ; renouvellement et résiliation expliqués ; restauration ;
 * aucun compte à rebours, aucune case pré-cochée ; aucune activation sans achat.
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, ScrollView, Switch, View } from 'react-native';
import { Card, SectionTitle } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Press } from '@/components/ui/Pressable';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { useDataEnvironment, useIsPremium, useMonetizationConfig } from '@/monetization/config';
import { useEntitlements } from '@/monetization/entitlements';
import {
  getOffers,
  MANAGE_SUBSCRIPTIONS_URL,
  purchase,
  restore,
  type PlanId,
  type PlanOffer,
} from '@/monetization/purchases';
import { useFavorites } from '@/state/favorites';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const BENEFITS: { icon: keyof typeof Ionicons.glyphMap; key: string }[] = [
  { icon: 'ban-outline', key: 'premium.benefitNoAds' },
  { icon: 'color-palette-outline', key: 'premium.benefitTheme' },
  { icon: 'image-outline', key: 'premium.benefitCards' },
  { icon: 'heart-outline', key: 'premium.benefitSupport' },
];

export default function PremiumScreen() {
  const c = useTheme();
  const { t } = useTranslation();
  const cfg = useMonetizationConfig().data;
  const env = useDataEnvironment();
  const premium = useIsPremium();
  const ent = useEntitlements();
  // Sélection stable (le filtrage dans le sélecteur créerait un nouveau tableau à chaque rendu).
  const favItems = useFavorites((s) => s.items);
  const favorites = useMemo(() => favItems.filter((i) => i.kind === 'team' && i.color), [favItems]);
  const clubTheme = useSettings((s) => s.clubTheme);
  const setClubTheme = useSettings((s) => s.setClubTheme);
  const [offers, setOffers] = useState<PlanOffer[] | null | undefined>(undefined);
  const [selected, setSelected] = useState<PlanId>('yearly');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getOffers()
      .then((o) => alive && setOffers(o))
      .catch(() => alive && setOffers(null));
    return () => {
      alive = false;
    };
  }, []);

  const ref = cfg?.premium.referencePrices;
  const priceOf = (id: PlanId) => offers?.find((o) => o.id === id)?.priceString ?? ref?.[id] ?? '—';
  const storeAvailable = !!offers && offers.length > 0;
  const plans: { id: PlanId; title: string; suffix: string; badge?: string }[] = [
    {
      id: 'yearly',
      title: t('premium.planYearly'),
      suffix: t('premium.perYear'),
      badge: t('premium.save'),
    },
    { id: 'monthly', title: t('premium.planMonthly'), suffix: t('premium.perMonth') },
    { id: 'lifetimeAdFree', title: t('premium.planLifetime'), suffix: t('premium.oneTime') },
  ];

  const buy = async () => {
    const offer = offers?.find((o) => o.id === selected);
    if (!offer) return;
    setBusy(true);
    setMessage(null);
    try {
      await purchase(offer);
    } catch {
      setMessage(t('premium.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader title={t('premium.title')} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl }}>
        <View style={{ alignItems: 'center', gap: space.sm, marginBottom: space.lg }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: c.accentFill,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="sparkles" size={30} color={c.textOnAccent} />
          </View>
          <Text variant="display" align="center">
            {t('premium.title')}
          </Text>
          <Text tone="secondary" align="center">
            {t('premium.tagline')}
          </Text>
        </View>

        {premium || (ent.lifetimeAdFree && ent.source === 'store') ? (
          <Card style={{ backgroundColor: c.accentSoft, marginBottom: space.lg }}>
            <Text variant="bodyStrong" tone="accent">
              {premium ? t('premium.active') : t('premium.activeAdFree')}
            </Text>
          </Card>
        ) : null}

        <Card style={{ gap: space.md }}>
          {BENEFITS.map((b) => (
            <View key={b.key} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Ionicons name={b.icon} size={20} color={c.accent} />
              <Text style={{ flex: 1 }}>{t(b.key)}</Text>
            </View>
          ))}
        </Card>

        {!cfg?.premium.enabled ? (
          <Text tone="secondary" align="center" style={{ marginTop: space.lg }}>
            {t('premium.soon')}
          </Text>
        ) : (
          <>
            <SectionTitle> </SectionTitle>
            <View style={{ gap: space.sm }}>
              {plans.map((p) => {
                const sel = selected === p.id;
                return (
                  <Press
                    key={p.id}
                    onPress={() => setSelected(p.id)}
                    haptic
                    highlight={false}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: sel }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: space.md,
                      padding: space.lg,
                      borderRadius: radius.lg,
                      backgroundColor: c.surface,
                      borderWidth: 2,
                      borderColor: sel ? c.accentFill : c.border,
                    }}
                  >
                    <Ionicons
                      name={sel ? 'radio-button-on' : 'radio-button-off'}
                      size={22}
                      color={sel ? c.accent : c.textTertiary}
                    />
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong">{p.title}</Text>
                      <Text variant="caption" tone="tertiary">
                        {priceOf(p.id)} {p.suffix}
                      </Text>
                    </View>
                    {p.badge ? (
                      <View
                        style={{
                          backgroundColor: c.accentSoft,
                          borderRadius: radius.pill,
                          paddingHorizontal: space.sm,
                          paddingVertical: 2,
                        }}
                      >
                        <Text variant="micro" tone="accent">
                          {p.badge}
                        </Text>
                      </View>
                    ) : null}
                  </Press>
                );
              })}
            </View>

            {offers === undefined ? (
              <ActivityIndicator color={c.accent} style={{ marginTop: space.lg }} />
            ) : storeAvailable ? (
              <Press
                onPress={() => void buy()}
                disabled={busy}
                haptic
                style={{
                  marginTop: space.lg,
                  backgroundColor: c.accentFill,
                  borderRadius: radius.pill,
                  paddingVertical: space.lg,
                  alignItems: 'center',
                }}
              >
                {busy ? (
                  <ActivityIndicator color={c.textOnAccent} />
                ) : (
                  <Text variant="bodyStrong" tone="onAccent">
                    {t('premium.subscribe')}
                  </Text>
                )}
              </Press>
            ) : (
              <Text tone="secondary" align="center" style={{ marginTop: space.lg }}>
                {t('premium.unavailable')}
              </Text>
            )}
            {!storeAvailable ? (
              <Text
                variant="caption"
                tone="tertiary"
                align="center"
                style={{ marginTop: space.sm }}
              >
                {t('premium.referencePrice')}
              </Text>
            ) : null}
            {message ? (
              <Text variant="caption" tone="danger" align="center" style={{ marginTop: space.sm }}>
                {message}
              </Text>
            ) : null}

            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'center',
                gap: space.lg,
                marginTop: space.lg,
                flexWrap: 'wrap',
              }}
            >
              <Press highlight={false} onPress={() => void restore()}>
                <Text variant="label" tone="accent">
                  {t('premium.restore')}
                </Text>
              </Press>
              <Press
                highlight={false}
                onPress={() => void Linking.openURL(MANAGE_SUBSCRIPTIONS_URL)}
              >
                <Text variant="label" tone="accent">
                  {t('premium.manage')}
                </Text>
              </Press>
              <Press highlight={false} onPress={() => router.push('/legal')}>
                <Text variant="label" tone="accent">
                  {t('premium.terms')}
                </Text>
              </Press>
            </View>
            <Text variant="caption" tone="tertiary" style={{ marginTop: space.lg }}>
              {t('premium.legal')}
            </Text>
          </>
        )}

        <SectionTitle>{t('premium.clubTheme')}</SectionTitle>
        <Card>
          <Text variant="caption" tone="secondary" style={{ marginBottom: space.sm }}>
            {favorites.length ? t('premium.clubThemeHint') : t('premium.clubThemeEmpty')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <Chip
              label={t('premium.clubThemeNone')}
              selected={!clubTheme}
              onPress={() => setClubTheme(null)}
            />
            {favorites.map((f) => (
              <Chip
                key={f.id}
                label={f.label}
                selected={clubTheme?.teamId === f.id}
                onPress={() =>
                  premium ? setClubTheme({ teamId: f.id, color: f.color! }) : undefined
                }
                left={
                  <View
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 6,
                      backgroundColor: f.color ?? c.accent,
                    }}
                  />
                }
              />
            ))}
          </View>
        </Card>

        {env === 'demo' ? (
          <Card
            style={{
              marginTop: space.lg,
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
            }}
          >
            <Text style={{ flex: 1 }} variant="label">
              {t('premium.demoPreview')}
            </Text>
            <Switch
              value={ent.source === 'demo_preview' && ent.premium}
              onValueChange={(v) => ent.setDemoPreview(v)}
              trackColor={{ true: c.accentFill, false: c.surfaceHigh }}
              accessibilityLabel={t('premium.demoPreview')}
            />
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}
