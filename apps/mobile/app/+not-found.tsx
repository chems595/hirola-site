import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EmptyState } from '@/components/ui/States';
import { useTheme } from '@/theme/ThemeProvider';

export default function NotFound() {
  const c = useTheme();
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center' }}>
      <EmptyState
        icon="help-circle-outline"
        title={t('errors.notFoundTitle')}
        body={t('errors.notFoundBody')}
        action={{ label: t('tabs.matches'), onPress: () => router.replace('/') }}
      />
    </View>
  );
}
