import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, type ColorValue } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

type IconName = keyof typeof Ionicons.glyphMap;

export default function TabsLayout() {
  const c = useTheme();
  const { t } = useTranslation();
  const icon = (on: IconName, off: IconName) => ({ color, focused }: { color: ColorValue; focused: boolean }) => <Ionicons name={focused ? on : off} size={22} color={typeof color === "string" ? color : c.textTertiary} />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.scheme === 'dark' ? c.accent : c.text,
        tabBarInactiveTintColor: c.textTertiary,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
        tabBarStyle: {
          backgroundColor: c.bgElevated,
          borderTopColor: c.border,
          height: Platform.OS === 'web' ? 62 : undefined,
          paddingTop: 4,
        },
        sceneStyle: { backgroundColor: c.bg },
        animation: 'shift',
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.matches'), tabBarIcon: icon('football', 'football-outline') }} />
      <Tabs.Screen name="competitions" options={{ title: t('tabs.competitions'), tabBarIcon: icon('trophy', 'trophy-outline') }} />
      <Tabs.Screen name="favorites" options={{ title: t('tabs.favorites'), tabBarIcon: icon('star', 'star-outline') }} />
      <Tabs.Screen name="search" options={{ title: t('tabs.search'), tabBarIcon: icon('search', 'search-outline') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings'), tabBarIcon: icon('settings', 'settings-outline') }} />
    </Tabs>
  );
}
