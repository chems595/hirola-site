import { addDays } from '@pf/domain';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, View } from 'react-native';
import { dayParts, relativeDay } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Press } from '../ui/Pressable';
import { Text } from '../ui/Text';

const RANGE = 21;
const ITEM_W = 54;

/** Sélecteur de jour horizontal (±3 semaines) + calendrier mensuel pour toute autre date. */
export function DateStrip({
  value,
  today,
  tz,
  locale,
  onChange,
}: {
  value: string;
  today: string;
  tz: string;
  locale: string;
  onChange: (d: string) => void;
}) {
  const c = useTheme();
  const { t } = useTranslation();
  const [calendar, setCalendar] = useState(false);
  const days = useMemo(
    () => Array.from({ length: RANGE * 2 + 1 }, (_, i) => addDays(today, i - RANGE)),
    [today],
  );
  const listRef = useRef<FlatList<string>>(null);
  const index = days.indexOf(value);

  useEffect(() => {
    if (index >= 0) listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
  }, [index]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm }}>
      <FlatList
        ref={listRef}
        data={days}
        horizontal
        keyExtractor={(d) => d}
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={Math.max(0, index)}
        getItemLayout={(_, i) => ({ length: ITEM_W, offset: ITEM_W * i + space.md, index: i })}
        contentContainerStyle={{ paddingHorizontal: space.md }}
        onScrollToIndexFailed={() => undefined}
        renderItem={({ item: d }) => {
          const sel = d === value;
          const rel = relativeDay(d, tz);
          const p = dayParts(d, locale);
          return (
            <Press
              haptic
              highlight={false}
              onPress={() => onChange(d)}
              accessibilityState={{ selected: sel }}
              accessibilityLabel={rel ? t(`common.${rel}`) : `${p.weekday} ${p.day} ${p.month}`}
              style={{
                width: ITEM_W - 6,
                marginHorizontal: 3,
                paddingVertical: 7,
                borderRadius: radius.md,
                alignItems: 'center',
                backgroundColor: sel ? c.accentFill : 'transparent',
              }}
            >
              <Text
                variant="micro"
                style={{
                  color: sel ? c.textOnAccent : rel === 'today' ? c.accent : c.textTertiary,
                  textTransform: 'uppercase',
                }}
                numberOfLines={1}
              >
                {p.weekday}
              </Text>
              <Text variant="heading" tabular style={{ color: sel ? c.textOnAccent : c.text }}>
                {p.day}
              </Text>
              {/* Repère « aujourd'hui » discret quand le jour n'est pas sélectionné */}
              <View
                style={{
                  width: 4,
                  height: 4,
                  borderRadius: 2,
                  marginTop: 2,
                  backgroundColor: rel === 'today' && !sel ? c.accent : 'transparent',
                }}
              />
            </Press>
          );
        }}
      />
      <Press
        onPress={() => setCalendar(true)}
        haptic
        accessibilityLabel={t('home.pickDate')}
        style={{
          padding: space.sm,
          marginRight: space.sm,
          borderRadius: radius.md,
          backgroundColor: c.surface,
        }}
      >
        <Ionicons name="calendar-outline" size={20} color={c.text} />
      </Press>
      <CalendarSheet
        key={calendar ? `open-${value}` : 'closed'}
        visible={calendar}
        value={value}
        today={today}
        locale={locale}
        onClose={() => setCalendar(false)}
        onPick={(d) => {
          setCalendar(false);
          onChange(d);
        }}
      />
    </View>
  );
}

function CalendarSheet({
  visible,
  value,
  today,
  locale,
  onClose,
  onPick,
}: {
  visible: boolean;
  value: string;
  today: string;
  locale: string;
  onClose: () => void;
  onPick: (d: string) => void;
}) {
  const c = useTheme();
  const { t } = useTranslation();
  const [month, setMonth] = useState(value.slice(0, 7));
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7; // semaine commençant lundi
  const cells = Array.from({ length: offset + daysInMonth }, (_, i) =>
    i < offset ? null : `${month}-${String(i - offset + 1).padStart(2, '0')}`,
  );
  const label = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(first);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2024, 0, 1 + i)),
    ),
  );
  const shift = (n: number) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Press
        highlight={false}
        scale={1}
        onPress={onClose}
        style={{ flex: 1, backgroundColor: c.overlay, justifyContent: 'center', padding: space.xl }}
        accessibilityLabel={t('common.close')}
      >
        <Press
          highlight={false}
          scale={1}
          onPress={() => undefined}
          style={{
            backgroundColor: c.bgElevated,
            borderRadius: radius.xl,
            padding: space.lg,
            alignSelf: 'center',
            width: '100%',
            maxWidth: 380,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: space.md,
            }}
          >
            <Press onPress={() => shift(-1)} style={{ padding: space.sm }} accessibilityLabel="-1">
              <Ionicons name="chevron-back" size={20} color={c.text} />
            </Press>
            <Text variant="heading" style={{ textTransform: 'capitalize' }}>
              {label}
            </Text>
            <Press onPress={() => shift(1)} style={{ padding: space.sm }} accessibilityLabel="+1">
              <Ionicons name="chevron-forward" size={20} color={c.text} />
            </Press>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {weekdays.map((w, i) => (
              <View
                key={`w${i}`}
                style={{ width: `${100 / 7}%`, alignItems: 'center', paddingBottom: space.sm }}
              >
                <Text variant="micro" tone="tertiary">
                  {w}
                </Text>
              </View>
            ))}
            {cells.map((d, i) => (
              <View key={d ?? `e${i}`} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 2 }}>
                {d ? (
                  <Press
                    onPress={() => onPick(d)}
                    haptic
                    highlight={false}
                    style={{
                      flex: 1,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor:
                        d === value ? c.accentFill : d === today ? c.accentSoft : 'transparent',
                    }}
                  >
                    <Text
                      variant="label"
                      tabular
                      style={{ color: d === value ? c.textOnAccent : c.text }}
                    >
                      {Number(d.slice(8))}
                    </Text>
                  </Press>
                ) : null}
              </View>
            ))}
          </View>
          <Press
            onPress={() => onPick(today)}
            style={{
              marginTop: space.md,
              alignSelf: 'center',
              paddingHorizontal: space.lg,
              paddingVertical: space.sm,
              borderRadius: radius.pill,
              backgroundColor: c.surfaceHigh,
            }}
          >
            <Text variant="label">{t('common.today')}</Text>
          </Press>
        </Press>
      </Press>
    </Modal>
  );
}
