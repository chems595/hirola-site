import { NOTIFICATION_CATEGORIES } from '@pf/domain';
import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Platform, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCompetitions } from '@/api/queries';
import { Card, InfoRow, SectionTitle } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Press } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { LANGUAGE_NAMES, LANGUAGES } from '@/i18n';
import { deviceTimeZone } from '@/lib/format';
import { showPrivacyOptions } from '@/monetization/ads';
import { useIsPremium, useMonetizationConfig } from '@/monetization/config';
import { deleteServerData } from '@/notifications/installation';
import { requestPushPermission } from '@/notifications/NotificationsBridge';
import { useFavorites } from '@/state/favorites';
import { useSettings, type LanguagePref, type ThemePref } from '@/state/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const ZONES = [
  'Europe/Paris',
  'Europe/London',
  'Europe/Madrid',
  'Europe/Berlin',
  'Africa/Casablanca',
  'Africa/Algiers',
  'Africa/Dakar',
  'Asia/Riyadh',
  'Asia/Dubai',
  'America/New_York',
  'America/Sao_Paulo',
  'Asia/Tokyo',
  'UTC',
];

function ToggleRow({
  label,
  hint,
  value,
  onChange,
  last,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  const c = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.md,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.border,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text>{label}</Text>
        {hint ? (
          <Text variant="caption" tone="tertiary">
            {hint}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: c.accentFill, false: c.surfaceHigh }}
        thumbColor={Platform.OS === 'android' ? (value ? c.text : c.textTertiary) : undefined}
        accessibilityLabel={label}
      />
    </View>
  );
}

export default function SettingsScreen() {
  const c = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const s = useSettings();
  const clearFavs = useFavorites((x) => x.clear);
  const env = useCompetitions().data?.meta.environment;
  const monetization = useMonetizationConfig().data;
  const isPremium = useIsPremium();
  const [notice, setNotice] = useState<string | null>(null);

  const themes: { k: ThemePref; l: string }[] = [
    { k: 'system', l: t('settings.themeSystem') },
    { k: 'dark', l: t('settings.themeDark') },
    { k: 'light', l: t('settings.themeLight') },
  ];

  const enableNotifications = async (on: boolean) => {
    if (!on) {
      s.setNotificationsEnabled(false);
      return;
    }
    const r = await requestPushPermission();
    if (r === 'granted') {
      s.setNotificationsEnabled(true);
      setNotice(null);
    } else
      setNotice(
        r === 'denied' ? t('settings.notificationsDenied') : t('settings.notificationsUnsupported'),
      );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + space.md,
        paddingHorizontal: space.lg,
        paddingBottom: space.xxxl,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Press
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityLabel={t('common.back')}
          style={{ padding: space.xs }}
        >
          <Ionicons name="chevron-back" size={24} color={c.text} />
        </Press>
        <Text variant="title">{t('tabs.settings')}</Text>
      </View>

      {monetization?.premium.enabled || env === 'demo' ? (
        <Press
          onPress={() => router.push('/premium')}
          style={{
            marginTop: space.lg,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.md,
            padding: space.lg,
            borderRadius: radius.lg,
            backgroundColor: c.accentSoft,
          }}
        >
          <Ionicons name="sparkles" size={22} color={c.accent} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" tone="accent">
              {isPremium ? t('premium.active') : t('premium.title')}
            </Text>
            <Text variant="caption" tone="secondary">
              {t('premium.nudgeBody')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.textTertiary} />
        </Press>
      ) : null}

      <SectionTitle>{t('settings.appearance')}</SectionTitle>
      <Card>
        <Text variant="label" tone="secondary" style={{ marginBottom: space.sm }}>
          {t('settings.theme')}
        </Text>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {themes.map((x) => (
            <Chip
              key={x.k}
              label={x.l}
              selected={s.theme === x.k}
              onPress={() => s.setTheme(x.k)}
            />
          ))}
        </View>
        <Text
          variant="label"
          tone="secondary"
          style={{ marginTop: space.lg, marginBottom: space.sm }}
        >
          {t('settings.language')}
        </Text>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          <Chip
            label={t('settings.languageSystem')}
            selected={s.language === 'system'}
            onPress={() => s.setLanguage('system')}
          />
          {LANGUAGES.map((l) => (
            <Chip
              key={l}
              label={LANGUAGE_NAMES[l]}
              selected={s.language === l}
              onPress={() => s.setLanguage(l as LanguagePref)}
            />
          ))}
        </View>
        <Text
          variant="label"
          tone="secondary"
          style={{ marginTop: space.lg, marginBottom: space.sm }}
        >
          {t('settings.timezone')}
        </Text>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          <Chip
            label={t('settings.timezoneDevice', { tz: deviceTimeZone() })}
            selected={s.timeZone === null}
            onPress={() => s.setTimeZone(null)}
          />
          {ZONES.map((z) => (
            <Chip
              key={z}
              label={z.split('/').pop()!.replace('_', ' ')}
              selected={s.timeZone === z}
              onPress={() => s.setTimeZone(z)}
            />
          ))}
        </View>
        <View style={{ marginTop: space.md }}>
          <ToggleRow label={t('settings.compact')} value={s.compact} onChange={s.setCompact} />
          <ToggleRow
            label={t('settings.dataSaver')}
            hint={t('settings.dataSaverHint')}
            value={s.dataSaver}
            onChange={s.setDataSaver}
            last
          />
        </View>
      </Card>

      <SectionTitle>{t('settings.notifications')}</SectionTitle>
      <Card>
        <ToggleRow
          label={t('settings.notificationsEnable')}
          hint={
            Platform.OS === 'web'
              ? t('settings.notificationsUnsupported')
              : t('settings.notificationsHint')
          }
          value={s.notificationsEnabled}
          onChange={(v) => void enableNotifications(v)}
          last={!s.notificationsEnabled}
        />
        {notice ? (
          <Text variant="caption" tone="warning" style={{ marginTop: space.sm }}>
            {notice}
          </Text>
        ) : null}
        {s.notificationsEnabled ? (
          <>
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: space.sm,
                paddingVertical: space.md,
              }}
            >
              {NOTIFICATION_CATEGORIES.map((cat) => (
                <Chip
                  key={cat}
                  label={t(`notifCategories.${cat}`)}
                  selected={s.categories.includes(cat)}
                  onPress={() => s.toggleCategory(cat)}
                />
              ))}
            </View>
            <ToggleRow
              label={t('settings.quietHours')}
              value={s.quietHours !== null}
              onChange={(v) => s.setQuietHours(v ? { start: '23:00', end: '07:00' } : null)}
              last
            />
          </>
        ) : null}
      </Card>

      <SectionTitle>{t('settings.privacy')}</SectionTitle>
      <Card>
        <Text tone="secondary">{t('settings.privacyHint')}</Text>
        <Press
          onPress={async () => {
            const done = await deleteServerData().catch(() => false);
            s.setNotificationsEnabled(false);
            setNotice(done ? t('settings.deleteDone') : t('settings.deleteNothing'));
          }}
          style={{
            marginTop: space.md,
            paddingVertical: space.md,
            paddingHorizontal: space.lg,
            borderRadius: radius.md,
            backgroundColor: c.dangerSoft,
          }}
        >
          <Text variant="bodyStrong" tone="danger">
            {t('settings.deleteServerData')}
          </Text>
          <Text variant="caption" tone="secondary">
            {t('settings.deleteServerDataHint')}
          </Text>
        </Press>
        {monetization?.ads.enabled ? (
          <Press
            onPress={() => void showPrivacyOptions()}
            style={{
              marginTop: space.sm,
              paddingVertical: space.md,
              paddingHorizontal: space.lg,
              borderRadius: radius.md,
              backgroundColor: c.surfaceHigh,
            }}
          >
            <Text variant="bodyStrong">{t('ads.privacyChoices')}</Text>
          </Press>
        ) : null}
        <Press
          onPress={() => {
            clearFavs();
            qc.clear();
          }}
          style={{
            marginTop: space.sm,
            paddingVertical: space.md,
            paddingHorizontal: space.lg,
            borderRadius: radius.md,
            backgroundColor: c.surfaceHigh,
          }}
        >
          <Text variant="bodyStrong">{t('settings.clearLocal')}</Text>
        </Press>
      </Card>

      <SectionTitle>{t('settings.about')}</SectionTitle>
      <Card style={{ paddingVertical: 0 }}>
        <InfoRow label={t('settings.version')} value={Constants.expoConfig?.version ?? '—'} />
        <InfoRow
          label={t('settings.environment')}
          value={
            env === 'demo' ? t('settings.envDemo') : env === 'live' ? t('settings.envLive') : '—'
          }
        />
        <View style={{ paddingVertical: space.md }}>
          <Text variant="bodyStrong">{t('settings.dataSources')}</Text>
          <Text variant="caption" tone="secondary">
            {t('settings.dataSourcesBody')}
          </Text>
        </View>
        <Press
          onPress={() => router.push('/legal')}
          style={{ paddingVertical: space.md, flexDirection: 'row', alignItems: 'center' }}
        >
          <Text variant="bodyStrong" style={{ flex: 1 }}>
            {t('settings.legal')}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={c.textTertiary} />
        </Press>
      </Card>
    </ScrollView>
  );
}
