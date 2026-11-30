import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, type ColorValue } from 'react-native';
import { useSettings, useSettingsHydrated } from '@/state/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

type IconName = keyof typeof Ionicons.glyphMap;

function TabIcon({
  on,
  off,
  color,
  focused,
  fallback,
}: {
  on: IconName;
  off: IconName;
  color: ColorValue;
  focused: boolean;
  fallback: string;
}) {
  return (
    <Ionicons
      name={focused ? on : off}
      size={22}
      color={typeof color === 'string' ? color : fallback}
    />
  );
}

export default function TabsLayout() {
  const c = useTheme();
  const { t } = useTranslation();
  const hydrated = useSettingsHydrated();
  const onboarded = useSettings((s) => s.onboarded);
  if (hydrated && !onboarded) return <Redirect href="/onboarding" />;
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
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.matches'),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              on="football"
              off="football-outline"
              color={color}
              focused={focused}
              fallback={c.textTertiary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="news"
        options={{
          title: t('tabs.news'),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              on="newspaper"
              off="newspaper-outline"
              color={color}
              focused={focused}
              fallback={c.textTertiary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="competitions"
        options={{
          title: t('tabs.competitions'),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              on="trophy"
              off="trophy-outline"
              color={color}
              focused={focused}
              fallback={c.textTertiary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="favorites"
        options={{
          title: t('tabs.favorites'),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              on="star"
              off="star-outline"
              color={color}
              focused={focused}
              fallback={c.textTertiary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: t('tabs.search'),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              on="search"
              off="search-outline"
              color={color}
              focused={focused}
              fallback={c.textTertiary}
            />
          ),
        }}
      />
    </Tabs>
  );
}
