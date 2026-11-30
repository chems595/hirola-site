/** Minuteur d'étape : démarrer, mettre en pause, terminé (vibration sur téléphone). */
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useT } from '@/i18n';
import { Press, T } from './kit';
import { radius, space, useTheme } from './theme';

export function StepTimer({ minutes }: { minutes: number }) {
  const c = useTheme();
  const { t } = useT();
  const [left, setLeft] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) return;
    timer.current = setInterval(() => {
      setLeft((v) => {
        if (v === null || v <= 1) {
          setRunning(false);
          if (Platform.OS !== 'web')
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
              () => undefined,
            );
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [running]);

  const done = left === 0;
  const label =
    left === null
      ? t('timer', { count: minutes })
      : done
        ? t('timerDone')
        : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  return (
    <Press
      onPress={() => {
        if (left === null || done) {
          setLeft(minutes * 60);
          setRunning(true);
        } else setRunning((r) => !r);
      }}
      accessibilityLabel={label}
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: space.md,
        paddingVertical: 6,
        borderRadius: radius.pill,
        backgroundColor: done ? c.greenSoft : c.accentSoft,
      }}
    >
      <Ionicons
        name={done ? 'checkmark-circle' : running ? 'pause' : 'timer-outline'}
        size={16}
        color={done ? c.green : c.accent}
      />
      <T
        size={14}
        weight="700"
        color={done ? c.green : c.accent}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {label}
      </T>
    </Press>
  );
}
