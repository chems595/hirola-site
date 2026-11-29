import { describe, expect, it } from 'vitest';
import { diffMatch, type CardEvent } from '../src';
import { goal, live, match, snap } from './factories';

const now = new Date('2026-11-29T20:15:00.000Z');
const kinds = (c: { kind: string }[]) => c.map((x) => x.kind);

describe('diffMatch', () => {
  it('ne produit rien pour le premier instantané (pas de rejeu historique)', () => {
    expect(diffMatch(null, snap(live(2, 1)), now)).toEqual([]);
  });

  it('est idempotent : même instantané ⇒ aucun changement', () => {
    const s = snap(live(1, 0), [goal('g1', 'home')]);
    expect(diffMatch(s, s, now)).toEqual([]);
  });

  it('détecte le coup d’envoi', () => {
    expect(kinds(diffMatch(snap(match()), snap(live(0, 0)), now))).toEqual(['kickoff']);
  });

  it('émet un but avec le buteur quand le score augmente et qu’un événement apparaît', () => {
    const c = diffMatch(snap(live(0, 0)), snap(live(1, 0), [goal('g1', 'home')]), now);
    expect(kinds(c)).toEqual(['goal']);
    expect(c[0]!.player?.name).toBe('Scorer g1');
    expect(c[0]!.dedupeKey).toBe('m1:goal:event:g1');
    expect(c[0]!.score).toEqual({ home: 1, away: 0 });
  });

  it('émet un but sans buteur si seul le score a changé (pas de buteur inventé)', () => {
    const c = diffMatch(snap(live(0, 0)), snap(live(0, 1)), now);
    expect(kinds(c)).toEqual(['goal']);
    expect(c[0]!.player).toBeNull();
    expect(c[0]!.side).toBe('away');
  });

  it('n’émet pas de but quand l’événement arrive après le score (pas de doublon)', () => {
    const a = snap(live(1, 0));
    const b = snap(live(1, 0), [goal('g1', 'home')]);
    expect(diffMatch(a, b, now)).toEqual([]);
  });

  it('gère plusieurs buts entre deux synchronisations', () => {
    const c = diffMatch(
      snap(live(0, 0)),
      snap(live(2, 1), [goal('g1', 'home'), goal('g2', 'away'), goal('g3', 'home')]),
      now,
    );
    expect(kinds(c)).toEqual(['goal', 'goal', 'goal']);
    expect(new Set(c.map((x) => x.dedupeKey)).size).toBe(3);
  });

  it('détecte un but annulé par baisse du score', () => {
    const c = diffMatch(snap(live(1, 0), [goal('g1', 'home')]), snap(live(0, 0)), now);
    expect(kinds(c)).toEqual(['goal_cancelled']);
  });

  it('but annulé via VAR avant baisse du score, puis baisse du score : une seule notification', () => {
    const g = goal('g1', 'home', { scoreAfter: { home: 1, away: 0 } });
    const s1 = snap(live(1, 0, { updatedAt: 't1' }), [g]);
    const s2 = snap(live(1, 0, { updatedAt: 't2' }), [{ ...g, cancelled: true }]);
    const s3 = snap(live(0, 0, { updatedAt: 't3' }), [{ ...g, cancelled: true }]);
    expect(kinds(diffMatch(s1, s2, now))).toEqual(['goal_cancelled']);
    expect(kinds(diffMatch(s2, s3, now))).toEqual([]);
  });

  it('un nouveau but au même score après annulation a une clé distincte', () => {
    const first = diffMatch(
      snap(live(0, 0, { updatedAt: 't1' })),
      snap(live(1, 0, { updatedAt: 't2' })),
      now,
    );
    const second = diffMatch(
      snap(live(0, 0, { updatedAt: 't3' })),
      snap(live(1, 0, { updatedAt: 't4' })),
      now,
    );
    expect(first[0]!.dedupeKey).not.toBe(second[0]!.dedupeKey);
  });

  it('carton rouge et second jaune déclenchent red_card, pas le jaune simple', () => {
    const card = (id: string, kind: CardEvent['kind']): CardEvent => ({
      id,
      type: 'card',
      kind,
      minute: 30,
      extraMinute: null,
      side: 'away',
      player: null,
      reason: null,
      provenance: live(0, 0).provenance,
    });
    const c = diffMatch(
      snap(live(0, 0)),
      snap(live(0, 0), [card('c1', 'yellow'), card('c2', 'red'), card('c3', 'second_yellow')]),
      now,
    );
    expect(kinds(c)).toEqual(['red_card', 'red_card']);
  });

  it('mi-temps, reprise, fin du match', () => {
    const ht = live(1, 0, { status: 'halftime' });
    expect(kinds(diffMatch(snap(live(1, 0)), snap(ht), now))).toEqual(['halftime']);
    expect(kinds(diffMatch(snap(ht), snap(live(1, 0, { status: 'second_half' })), now))).toEqual([
      'second_half_started',
    ]);
    expect(
      kinds(
        diffMatch(
          snap(live(1, 0, { status: 'second_half' })),
          snap(live(1, 0, { status: 'finished' })),
          now,
        ),
      ),
    ).toEqual(['full_time']);
  });

  it('prolongations puis tirs au but', () => {
    const et = live(1, 1, { status: 'extra_time' });
    expect(
      kinds(diffMatch(snap(live(1, 1, { status: 'extra_time_break' })), snap(et), now)),
    ).toEqual(['extra_time_started']);
    expect(
      kinds(diffMatch(snap(et), snap(live(1, 1, { status: 'penalty_shootout' })), now)),
    ).toEqual(['penalty_shootout_started']);
  });

  it('report et changement d’horaire', () => {
    expect(kinds(diffMatch(snap(match()), snap(match({ status: 'postponed' })), now))).toEqual([
      'postponed',
    ]);
    expect(
      kinds(diffMatch(snap(match()), snap(match({ kickoff: '2026-11-29T21:00:00.000Z' })), now)),
    ).toEqual(['kickoff_time_changed']);
  });

  it('suspension puis reprise puis abandon', () => {
    const s = live(0, 0, { status: 'suspended', updatedAt: 't1' });
    expect(kinds(diffMatch(snap(live(0, 0)), snap(s), now))).toEqual(['suspended']);
    expect(kinds(diffMatch(snap(s), snap(live(0, 0, { status: 'second_half' })), now))).toEqual([
      'resumed',
      'second_half_started',
    ]);
    expect(kinds(diffMatch(snap(s), snap(live(0, 0, { status: 'abandoned' })), now))).toEqual([
      'abandoned',
    ]);
  });

  it('ignore une régression de statut (correction fournisseur) sans notifier', () => {
    const fin = live(2, 0, { status: 'finished' });
    expect(diffMatch(snap(fin), snap(live(2, 0, { status: 'second_half' })), now)).toEqual([]);
  });

  it('publication des compositions', () => {
    expect(kinds(diffMatch(snap(match(), [], false), snap(match(), [], true), now))).toEqual([
      'lineups_published',
    ]);
  });

  it('est déterministe', () => {
    const a = snap(live(0, 0));
    const b = snap(
      live(2, 0, { status: 'halftime' }),
      [goal('g1', 'home'), goal('g2', 'home')],
      true,
    );
    expect(diffMatch(a, b, now)).toEqual(diffMatch(a, b, now));
  });

  it('premier chargement des détails : aucun événement historique notifié', () => {
    const red: CardEvent = {
      id: 'r1',
      type: 'card',
      kind: 'red',
      minute: 20,
      extraMinute: null,
      side: 'home',
      player: null,
      reason: null,
      provenance: live(0, 0).provenance,
    };
    const prev = { ...snap(live(1, 0)), detailsKnown: false };
    const next = snap(live(1, 0), [goal('g1', 'home'), red], true);
    expect(diffMatch(prev, next, now)).toEqual([]);
  });

  it('détails inconnus + nouveau but : buteur seulement si le score correspond exactement', () => {
    const prev = { ...snap(live(1, 0)), detailsKnown: false };
    const old = goal('g1', 'home', {
      scoreAfter: { home: 1, away: 0 },
      player: { id: 'p1', name: 'Ancien', photoUrl: null },
    });
    const fresh = goal('g2', 'home', {
      scoreAfter: { home: 2, away: 0 },
      player: { id: 'p2', name: 'Nouveau', photoUrl: null },
    });
    const c = diffMatch(prev, snap(live(2, 0), [old, fresh]), now);
    expect(c.map((x) => x.player?.name)).toEqual(['Nouveau']);
    const noScore = diffMatch(
      prev,
      snap(live(2, 0), [goal('g1', 'home'), goal('g2', 'home')]),
      now,
    );
    expect(noScore[0]!.player).toBeNull(); // jamais de buteur deviné
  });
});
