import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useT } from '@/i18n';
import { useApp } from '@/state/store';
import { useTheme } from '@/ui/theme';

type Icon = keyof typeof Ionicons.glyphMap;

export default function TabsLayout() {
  const c = useTheme();
  const { t } = useT();
  const shoppingCount = useApp((s) => s.shopping.filter((i) => !i.checked).length);
  const icon = (on: Icon, off: Icon) =>
    function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
      return (
        <Ionicons
          name={focused ? on : off}
          size={23}
          color={typeof color === 'string' ? color : c.textTertiary}
        />
      );
    };
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.textTertiary,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t('tabCook'), tabBarIcon: icon('restaurant', 'restaurant-outline') }}
      />
      <Tabs.Screen
        name="recipes"
        options={{ title: t('tabRecipes'), tabBarIcon: icon('book', 'book-outline') }}
      />
      <Tabs.Screen
        name="favorites"
        options={{ title: t('tabFavorites'), tabBarIcon: icon('heart', 'heart-outline') }}
      />
      <Tabs.Screen
        name="shopping"
        options={{
          title: t('tabShopping'),
          tabBarIcon: icon('cart', 'cart-outline'),
          tabBarBadge: shoppingCount || undefined,
        }}
      />
    </Tabs>
  );
}
