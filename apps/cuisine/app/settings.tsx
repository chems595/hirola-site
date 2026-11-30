/** Réglages : langue, informations honnêtes sur l'application. */
import Constants from 'expo-constants';
import { ScrollView, View } from 'react-native';
import { LANGS, type Lang } from '@/data/types';
import { useT } from '@/i18n';
import { useApp } from '@/state/store';
import { Chip, Header, T } from '@/ui/kit';
import { radius, space, useTheme } from '@/ui/theme';

const NAMES: Record<Lang, string> = {
  fr: 'Français',
  en: 'English',
  es: 'Español',
  it: 'Italiano',
  ar: 'العربية',
};

export default function Settings() {
  const c = useTheme();
  const { t } = useT();
  const pref = useApp((s) => s.lang);
  const setLang = useApp((s) => s.setLang);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
      <Header back title={t('settings')} />
      <View style={{ paddingHorizontal: space.lg, gap: space.lg }}>
        <T size={13} weight="700" color={c.textSecondary} style={{ textTransform: 'uppercase' }}>
          {t('language')}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <Chip
            label={t('system')}
            selected={pref === 'system'}
            onPress={() => setLang('system')}
          />
          {LANGS.map((l) => (
            <Chip key={l} label={NAMES[l]} selected={pref === l} onPress={() => setLang(l)} />
          ))}
        </View>
        <T
          size={13}
          weight="700"
          color={c.textSecondary}
          style={{ textTransform: 'uppercase', marginTop: space.md }}
        >
          {t('about')}
        </T>
        <View
          style={{
            backgroundColor: c.surface,
            borderRadius: radius.lg,
            padding: space.lg,
            borderWidth: 1,
            borderColor: c.border,
            gap: space.sm,
          }}
        >
          <T style={{ lineHeight: 22 }}>{t('aboutText')}</T>
          <T size={13} color={c.textTertiary}>
            {t('version', { v: Constants.expoConfig?.version ?? '0.1.0' })}
          </T>
        </View>
      </View>
    </ScrollView>
  );
}
