/** Informations légales accessibles dans l'application (textes provisoires à faire valider). */
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { Card, SectionTitle } from '@/components/ui/Card';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import licenses from '@/legal/licenses.json';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

export default function LegalScreen() {
  const c = useTheme();
  const { t } = useTranslation();
  const sections: [string, string][] = [
    ['legal.privacyTitle', 'legal.privacyBody'],
    ['legal.sourcesTitle', 'legal.sourcesBody'],
    ['legal.termsTitle', 'legal.termsBody'],
  ];
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader title={t('legal.title')} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl }}>
        <Card style={{ backgroundColor: c.warningSoft }}>
          <Text variant="caption" tone="warning">
            {t('legal.draft')}
          </Text>
        </Card>
        {sections.map(([title, body]) => (
          <View key={title}>
            <SectionTitle>{t(title)}</SectionTitle>
            <Card>
              <Text tone="secondary">{t(body)}</Text>
            </Card>
          </View>
        ))}
        <SectionTitle>{t('legal.licensesTitle')}</SectionTitle>
        <Card style={{ gap: 6 }}>
          <Text tone="secondary">{t('legal.licensesBody')}</Text>
          {(licenses as { name: string; license: string }[]).map((l) => (
            <View
              key={l.name}
              style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}
            >
              <Text variant="caption" style={{ flexShrink: 1 }}>
                {l.name}
              </Text>
              <Text variant="caption" tone="tertiary">
                {l.license}
              </Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}
