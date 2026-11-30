import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ApiError } from '@/api/client';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Press } from './Pressable';
import { Text } from './Text';

export function EmptyState({
  icon = 'calendar-clear-outline',
  title,
  body,
  action,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  const c = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        paddingVertical: space.xxxl,
        paddingHorizontal: space.xxl,
        gap: space.md,
      }}
    >
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: c.surfaceHigh,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={28} color={c.textSecondary} />
      </View>
      <Text variant="heading" align="center">
        {title}
      </Text>
      {body ? (
        <Text tone="secondary" align="center">
          {body}
        </Text>
      ) : null}
      {action ? (
        <Press
          onPress={action.onPress}
          style={{
            marginTop: space.sm,
            backgroundColor: c.accentFill,
            paddingHorizontal: space.xl,
            paddingVertical: space.md,
            borderRadius: radius.pill,
          }}
          haptic
        >
          <Text variant="bodyStrong" tone="onAccent">
            {action.label}
          </Text>
        </Press>
      ) : null}
    </View>
  );
}

/** Erreur explicite : on dit à l'utilisateur QUI est en cause (réseau, serveur, fournisseur). */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  const kind = error instanceof ApiError ? error.kind : 'server';
  const map = {
    offline: {
      icon: 'cloud-offline-outline',
      title: t('errors.offlineTitle'),
      body: t('errors.offlineBody'),
    },
    backend_unreachable: {
      icon: 'server-outline',
      title: t('errors.backendTitle'),
      body: t('errors.backendBody'),
    },
    provider_unavailable: {
      icon: 'pulse-outline',
      title: t('errors.providerTitle'),
      body: t('errors.providerBody'),
    },
    not_in_plan: {
      icon: 'lock-closed-outline',
      title: t('errors.notInPlanTitle'),
      body: t('errors.notInPlanBody'),
    },
    not_found: {
      icon: 'help-circle-outline',
      title: t('errors.notFoundTitle'),
      body: t('errors.notFoundBody'),
    },
    rate_limited: {
      icon: 'hourglass-outline',
      title: t('errors.rateLimitedTitle'),
      body: t('errors.rateLimitedBody'),
    },
    bad_request: {
      icon: 'alert-circle-outline',
      title: t('errors.serverTitle'),
      body: t('errors.serverBody'),
    },
    server: {
      icon: 'alert-circle-outline',
      title: t('errors.serverTitle'),
      body: t('errors.serverBody'),
    },
  } as const;
  const m = map[kind];
  return (
    <EmptyState
      icon={m.icon}
      title={m.title}
      body={m.body}
      action={
        onRetry && kind !== 'not_found' && kind !== 'not_in_plan'
          ? { label: t('common.retry'), onPress: onRetry }
          : undefined
      }
    />
  );
}
