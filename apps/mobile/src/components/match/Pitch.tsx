/**
 * Terrain graphique : placement des titulaires selon la grille FOURNIE par la source.
 * Sans grille complète, le terrain n'est pas dessiné (aucune position inventée).
 */
import { resolveAwayKit, type LineupPlayer, type MatchLineups, type TeamLineup } from '@pf/domain';
import { router } from 'expo-router';
import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { kitFor, PlayerFigure } from '../ui/PlayerFigure';
import { Press } from '../ui/Pressable';
import { Text } from '../ui/Text';

export function hasFullGrid(l: TeamLineup): boolean {
  return l.starters.length >= 7 && l.starters.every((p) => p.grid !== null);
}

function shortName(name: string): string {
  const parts = name.split(' ');
  return parts.length > 1 ? parts.slice(1).join(' ') : name;
}

function positions(
  l: TeamLineup,
  half: 'top' | 'bottom',
): { p: LineupPlayer; x: number; y: number }[] {
  const rows = Math.max(...l.starters.map((p) => p.grid?.row ?? 1));
  const perRow = new Map<number, number>();
  for (const p of l.starters) perRow.set(p.grid!.row, (perRow.get(p.grid!.row) ?? 0) + 1);
  return l.starters.map((p) => {
    const { row, col } = p.grid!;
    const count = perRow.get(row) ?? 1;
    const depth = rows <= 1 ? 0.5 : (row - 1) / (rows - 1); // 0 = gardien, 1 = attaque
    const yHalf = 0.085 + depth * 0.36;
    const y = half === 'bottom' ? 1 - yHalf : yHalf;
    let x = col / (count + 1);
    if (half === 'top') x = 1 - x; // vue miroir pour l'équipe du haut
    return { p, x, y };
  });
}

export function Pitch({
  lineups,
  highlightIds = [],
}: {
  lineups: MatchLineups;
  highlightIds?: string[];
}) {
  const c = useTheme();
  const [w, setW] = useState(0);
  const h = w * 1.45;
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);
  const items = [
    ...positions(lineups.away, 'top').map((x) => ({ ...x, side: 'away' as const })),
    ...positions(lineups.home, 'bottom').map((x) => ({ ...x, side: 'home' as const })),
  ];
  const line = c.pitchLine;
  // Tenue réellement portée si la source la fournit ; sinon, couleurs du club avec
  // tenue alternative pour les visiteurs en cas de confusion (comme sur un vrai terrain).
  const homeKit = kitFor(lineups.home.team, lineups.home.kit ?? null);
  const outfield = {
    home: homeKit,
    away: lineups.away.kit ?? resolveAwayKit(homeKit, kitFor(lineups.away.team)),
  };
  return (
    <View
      onLayout={onLayout}
      style={{
        width: '100%',
        borderRadius: radius.lg,
        overflow: 'hidden',
        backgroundColor: c.pitch,
      }}
    >
      {w > 0 ? (
        <View style={{ width: w, height: h }}>
          <Svg width={w} height={h} style={{ position: 'absolute' }}>
            {Array.from({ length: 8 }, (_, i) => (
              <Rect
                key={i}
                x={0}
                y={(h / 8) * i}
                width={w}
                height={h / 8}
                fill={i % 2 ? 'rgba(255,255,255,0.025)' : 'transparent'}
              />
            ))}
            <Rect
              x={10}
              y={10}
              width={w - 20}
              height={h - 20}
              stroke={line}
              strokeWidth={1.5}
              fill="none"
            />
            <Line x1={10} y1={h / 2} x2={w - 10} y2={h / 2} stroke={line} strokeWidth={1.5} />
            <Circle
              cx={w / 2}
              cy={h / 2}
              r={w * 0.13}
              stroke={line}
              strokeWidth={1.5}
              fill="none"
            />
            <Rect
              x={w * 0.22}
              y={10}
              width={w * 0.56}
              height={h * 0.14}
              stroke={line}
              strokeWidth={1.5}
              fill="none"
            />
            <Rect
              x={w * 0.36}
              y={10}
              width={w * 0.28}
              height={h * 0.05}
              stroke={line}
              strokeWidth={1.5}
              fill="none"
            />
            <Rect
              x={w * 0.22}
              y={h - 10 - h * 0.14}
              width={w * 0.56}
              height={h * 0.14}
              stroke={line}
              strokeWidth={1.5}
              fill="none"
            />
            <Rect
              x={w * 0.36}
              y={h - 10 - h * 0.05}
              width={w * 0.28}
              height={h * 0.05}
              stroke={line}
              strokeWidth={1.5}
              fill="none"
            />
          </Svg>
          {items.map(({ p, x, y, side }) => {
            const size = Math.max(26, Math.min(36, w / 11));
            const hl = highlightIds.includes(p.player.id);
            const isKeeper = p.position === 'G' || p.grid?.row === 1;
            return (
              <Press
                key={`${side}${p.player.id}`}
                highlight={false}
                onPress={() =>
                  router.push({ pathname: '/player/[id]', params: { id: p.player.id } })
                }
                accessibilityLabel={`${p.number ?? ''} ${p.player.name}`}
                style={{
                  position: 'absolute',
                  left: x * w - 40,
                  top: y * h - (size * 1.45) / 2,
                  width: 80,
                  alignItems: 'center',
                }}
              >
                <View
                  style={{
                    borderRadius: 6,
                    borderWidth: hl ? 2 : 0,
                    borderColor: c.yellowCard,
                  }}
                >
                  <PlayerFigure
                    kit={
                      isKeeper
                        ? kitFor(lineups[side].team, lineups[side].goalkeeperKit ?? null)
                        : outfield[side]
                    }
                    number={p.number}
                    size={size}
                    illustration={p.player.illustration ?? null}
                    photoUrl={p.player.photoUrl}
                  />
                </View>
                <Text
                  variant="micro"
                  numberOfLines={1}
                  style={{
                    color: '#FFFFFF',
                    marginTop: 3,
                    textShadowColor: 'rgba(0,0,0,0.6)',
                    textShadowRadius: 3,
                    letterSpacing: 0,
                  }}
                >
                  {p.captain ? '© ' : ''}
                  {shortName(p.player.name)}
                </Text>
              </Press>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
