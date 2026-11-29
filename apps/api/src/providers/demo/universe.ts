/**
 * Univers de DÉMONSTRATION entièrement fictif (pays, compétitions, clubs, joueurs).
 *
 * Choix délibéré : aucun nom de club, de compétition ou de joueur réel n'est utilisé, afin de ne
 * jamais associer un score inventé à une entité réelle. Les codes pays utilisent la plage
 * ISO 3166 « XA–XZ » réservée aux usages privés. Toutes les réponses portent
 * `environment: "demo"` et la provenance `demo`.
 */
import type {
  CompetitionType,
  Country,
  Gender,
  Kit,
  KitPattern,
  PlayerIllustration,
} from '@pf/domain';
import { Rng } from '../../lib/prng';

export interface DemoCountry extends Country {
  /** Décalage horaire « local » utilisé pour placer les coups d'envoi (heures). */
  utcOffset: number;
  syllables: { a: string[]; b: string[]; club: string[] };
}

export interface DemoTeam {
  id: string;
  name: string;
  shortName: string;
  code: string;
  color: string;
  kit: Kit;
  country: DemoCountry;
  gender: Gender;
  strength: number;
  founded: number;
  venue: { name: string; city: string; capacity: number };
  coach: string;
  players: DemoPlayer[];
}

export interface DemoPlayer {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  position: 'G' | 'D' | 'M' | 'F';
  number: number;
  birthDate: string;
  heightCm: number;
  foot: 'left' | 'right' | 'both';
  nationality: Country;
  /** Apparence illustrée (joueur fictif). */
  illustration: PlayerIllustration;
  teamId: string;
  /** Club précédent (fictif) pour l'historique de carrière. */
  previousTeamId: string | null;
  joinedYear: number;
}

export interface DemoCompetitionDef {
  id: string;
  name: string;
  shortName: string;
  type: CompetitionType;
  gender: Gender;
  country: Country;
  tier: number;
  format: 'league' | 'knockout' | 'showcase' | 'friendlies';
  teamIds: string[];
  /** Ligue : répartition des matchs d'une journée par jour (0 = vendredi … 3 = lundi). */
  dayWeights?: number[];
  /** Heures locales de coup d'envoi. */
  slots?: string[];
  utcOffset: number;
  /** Coupe : semaines (depuis le début de saison) de chaque tour. */
  roundWeeks?: number[];
  /** Coupe : décalage en jours depuis le début de semaine de saison (vendredi) : 4 = mardi, 5 = mercredi. */
  roundWeekday?: number;
}

const COUNTRIES: DemoCountry[] = [
  {
    code: 'XA',
    name: 'Avalonia',
    utcOffset: 1,
    syllables: {
      a: ['Mont', 'Val', 'Beau', 'Bel', 'Roche', 'Clair', 'Lune', 'Port', 'Haut', 'Grand'],
      b: ['bourg', 'rive', 'mont', 'lac', 'pierre', 'fort', 'vallon', 'champ', 'court', 'mare'],
      club: ['Olympique {c}', 'Racing {c}', 'Stade {c}', 'AS {c}', '{c} FC', 'US {c}'],
    },
  },
  {
    code: 'XB',
    name: 'Borealis',
    utcOffset: 0,
    syllables: {
      a: ['North', 'Ash', 'Brook', 'Kings', 'Stone', 'Elm', 'Fair', 'Black', 'West', 'Red'],
      b: ['gate', 'ford', 'bridge', 'wick', 'field', 'haven', 'moor', 'ton', 'dale', 'bury'],
      club: ['{c} United', '{c} Rovers', '{c} Athletic', '{c} Town', '{c} City', '{c} Wanderers'],
    },
  },
  {
    code: 'XC',
    name: 'Caldera',
    utcOffset: -3,
    syllables: {
      a: ['San', 'Villa', 'Puerto', 'Monte', 'Agua', 'Sierra', 'Costa', 'Río', 'Alto', 'Campo'],
      b: ['luna', 'verde', 'claro', 'sol', 'mar', 'piedra', 'blanca', 'rojo', 'fuerte', 'nueva'],
      club: ['Club {c}', 'Deportivo {c}', 'Atlético {c}', 'Unión {c}', 'Sporting {c}', 'Real {c}'],
    },
  },
  {
    code: 'XD',
    name: 'Dunmore',
    utcOffset: 2,
    syllables: {
      a: ['Eichen', 'Berg', 'Wald', 'Stein', 'Linden', 'Hoch', 'Falken', 'Rosen', 'Neu', 'Kron'],
      b: ['hausen', 'dorf', 'feld', 'burg', 'heim', 'bach', 'stadt', 'brück', 'au', 'tal'],
      club: ['SV {c}', 'FC {c}', 'TSV {c}', 'Borussia {c}', 'SC {c}', 'Union {c}'],
    },
  },
  {
    code: 'XE',
    name: 'Estoria',
    utcOffset: 1,
    syllables: {
      a: ['Castel', 'Porto', 'Monte', 'Villa', 'Santa', 'Borgo', 'Rocca', 'Valle', 'Lago', 'Ponte'],
      b: ['nero', 'fiore', 'mare', 'vento', 'sole', 'luce', 'verde', 'alto', 'rosa', 'bianco'],
      club: ['AC {c}', 'US {c}', '{c} Calcio', 'Virtus {c}', 'Sporting {c}', 'Atletico {c}'],
    },
  },
  {
    code: 'XF',
    name: 'Fjordheim',
    utcOffset: 1,
    syllables: {
      a: ['Fjell', 'Vik', 'Strand', 'Nord', 'Is', 'Skog', 'Elv', 'Berg', 'Sol', 'Havn'],
      b: ['heim', 'vik', 'dal', 'by', 'sund', 'nes', 'stad', 'vang', 'ås', 'øy'],
      club: ['{c} IL', '{c} FK', '{c} BK', '{c} IF', 'Sportsklubb {c}', '{c} Fotball'],
    },
  },
  {
    code: 'XK',
    name: 'Kestrel Isles',
    utcOffset: 9,
    syllables: {
      a: ['Aka', 'Hiro', 'Kawa', 'Mori', 'Sora', 'Taka', 'Yama', 'Umi', 'Kaze', 'Hoshi'],
      b: ['zaki', 'mura', 'hama', 'gawa', 'shima', 'oka', 'no', 'tani', 'ba', 'saka'],
      club: ['{c} FC', '{c} United', 'Sporting {c}', '{c} Stars', '{c} Waves', 'Real {c}'],
    },
  },
  {
    code: 'XM',
    name: 'Marisol',
    utcOffset: -5,
    syllables: {
      a: ['Bela', 'Nova', 'Santa', 'Porto', 'Vila', 'Rio', 'Serra', 'Campo', 'Lagoa', 'Ilha'],
      b: ['vista', 'flor', 'mar', 'sol', 'verde', 'alegre', 'branca', 'grande', 'nova', 'clara'],
      club: ['{c} EC', 'Esporte {c}', 'Atlético {c}', '{c} FC', 'Sport {c}', 'Grêmio {c}'],
    },
  },
  {
    code: 'XH',
    name: 'Halvaria',
    utcOffset: 3,
    syllables: {
      a: ['Kara', 'Ak', 'Yeni', 'Gün', 'Deniz', 'Tepe', 'Göl', 'Ilık', 'Kale', 'Bahar'],
      b: ['su', 'köy', 'dere', 'kent', 'ova', 'yaka', 'tepe', 'bük', 'han', 'lar'],
      club: ['{c}spor', '{c} SK', '{c} Gençlik', '{c} Belediye', '{c} FK', '{c} İdman'],
    },
  },
  {
    code: 'XL',
    name: 'Lumen',
    utcOffset: 8,
    syllables: {
      a: ['Jin', 'Lan', 'Shan', 'Hai', 'Long', 'Ming', 'Feng', 'Bai', 'Tian', 'Qing'],
      b: ['zhou', 'men', 'ning', 'yang', 'cheng', 'jiang', 'hai', 'shan', 'ling', 'tai'],
      club: ['{c} FC', '{c} Dragons', '{c} Tigers', '{c} Phoenix', '{c} United', '{c} Star'],
    },
  },
];

const INTERNATIONAL: Country = { code: 'XX', name: 'International (démo)' };

const FIRST_NAMES = [
  'Adam',
  'Amir',
  'Bruno',
  'Caio',
  'Daniel',
  'Elias',
  'Emil',
  'Enzo',
  'Felix',
  'Gabriel',
  'Hugo',
  'Ilyes',
  'Ivan',
  'Jonas',
  'Kenji',
  'Leon',
  'Luca',
  'Malik',
  'Mateo',
  'Milan',
  'Nico',
  'Noah',
  'Omar',
  'Oscar',
  'Rafael',
  'Sami',
  'Tariq',
  'Teo',
  'Victor',
  'Yanis',
];
const FIRST_NAMES_W = [
  'Alba',
  'Amira',
  'Ana',
  'Clara',
  'Elin',
  'Emma',
  'Ines',
  'Ida',
  'Julia',
  'Lea',
  'Lina',
  'Maja',
  'Maya',
  'Mila',
  'Nora',
  'Rosa',
  'Sara',
  'Selma',
  'Yara',
  'Zoé',
];
const LAST_A = [
  'Vor',
  'Del',
  'Kar',
  'Mor',
  'Bel',
  'Sar',
  'Tal',
  'Ren',
  'Dar',
  'Lun',
  'Ost',
  'Var',
  'Kel',
  'Ami',
  'Zan',
];
const LAST_B = [
  'enko',
  'ani',
  'ström',
  'ez',
  'ovic',
  'inho',
  'mann',
  'eau',
  'etti',
  'ou',
  'ski',
  'ara',
  'son',
  'ier',
  'adi',
];

const FORMATION_COUNTS = { G: 3, D: 7, M: 7, F: 5 } as const;

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function hsl(h: number, s: number, l: number): string {
  // Conversion HSL → hex pour une couleur décorative stable.
  const a = (s * Math.min(l, 1 - l)) / 1;
  const f = (n: number): string => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * c)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

const SECONDARIES = ['#FFFFFF', '#111418', '#F2C230', '#1E3A8A', '#0B6B3A', '#C8102E'];
const PATTERNS: KitPattern[] = ['plain', 'plain', 'plain', 'stripes', 'hoops', 'sash', 'halves'];
const SKIN_TONES = ['#F1C27D', '#E0AC69', '#C68642', '#8D5524', '#FFDBAC', '#A0522D', '#6B3E26'];
const HAIR_COLORS = ['#1B1209', '#2A1B12', '#4A2C17', '#6B3E1F', '#A0703B', '#D2B48C', '#0E0E0E'];

function makeKit(rng: Rng, primary: string): Kit {
  const secondary = rng.pick(SECONDARIES.filter((c) => c.toLowerCase() !== primary.toLowerCase()));
  const pattern = rng.pick(PATTERNS);
  return { primary, secondary, number: pattern === 'plain' ? secondary : '#FFFFFF', pattern };
}

function makeIllustration(rng: Rng): PlayerIllustration {
  return {
    skinTone: rng.pick(SKIN_TONES),
    hairColor: rng.pick(HAIR_COLORS),
    hairStyle: rng.int(0, 5),
  };
}

export interface DemoUniverse {
  countries: DemoCountry[];
  teams: Map<string, DemoTeam>;
  players: Map<string, DemoPlayer>;
  competitions: DemoCompetitionDef[];
}

export function buildUniverse(seed: string): DemoUniverse {
  const rng = new Rng(`${seed}:universe`);
  const teams = new Map<string, DemoTeam>();
  const players = new Map<string, DemoPlayer>();
  const usedNames = new Set<string>();
  const usedCodes = new Set<string>();
  const competitions: DemoCompetitionDef[] = [];
  let teamSeq = 0;

  const makeTeam = (country: DemoCountry, gender: Gender, baseCity?: string): DemoTeam => {
    let city = baseCity ?? '';
    let name = '';
    for (let tries = 0; tries < 200; tries++) {
      if (!baseCity) city = cap(rng.pick(country.syllables.a) + rng.pick(country.syllables.b));
      name = rng.pick(country.syllables.club).replace('{c}', city);
      if (gender === 'women') name = `${name} (F)`;
      if (!usedNames.has(name)) break;
    }
    usedNames.add(name);
    const id = `t_demo_${++teamSeq}`;
    // Code à 3 lettres unique dans l'univers (évite deux « POR » dans le même championnat).
    const letters = city
      .normalize('NFD')
      .replace(/[^A-Za-z]/g, '')
      .toUpperCase();
    const candidates = [
      letters.slice(0, 3),
      letters[0]! + letters.slice(-2),
      letters[0]! + letters[2]! + letters[4]!,
      letters[0]! + letters[1]! + letters.at(-1)!,
      letters[0]! + letters[3]! + letters.at(-1)!,
    ];
    let code =
      candidates.find((x) => x.length === 3 && !usedCodes.has(x)) ??
      `${letters[0]}${teamSeq + 1}`.slice(0, 3);
    if (usedCodes.has(code)) code = `${letters.slice(0, 2)}${String(teamSeq).slice(-1)}`;
    usedCodes.add(code);
    const primaryColor = hsl(rng.int(0, 359), 0.62, 0.48);
    const team: DemoTeam = {
      id,
      name,
      shortName: city,
      code,
      color: primaryColor,
      kit: makeKit(rng, primaryColor),
      country,
      gender,
      strength: 0.65 + rng.next() * 0.75,
      founded: rng.int(1872, 1998),
      venue: { name: `Stade de ${city}`, city, capacity: rng.int(8, 75) * 1000 },
      coach: `${rng.pick(FIRST_NAMES)} ${cap(rng.pick(LAST_A).toLowerCase())}${rng.pick(LAST_B)}`,
      players: [],
    };
    // Effectif
    let num = 1;
    for (const pos of ['G', 'D', 'M', 'F'] as const) {
      for (let i = 0; i < FORMATION_COUNTS[pos]; i++) {
        const firstName = rng.pick(gender === 'women' ? FIRST_NAMES_W : FIRST_NAMES);
        const lastName = rng.pick(LAST_A) + rng.pick(LAST_B);
        const p: DemoPlayer = {
          id: `p_demo_${teamSeq}_${num}`,
          name: `${firstName} ${lastName}`,
          firstName,
          lastName,
          position: pos,
          number: pos === 'G' && i === 0 ? 1 : num === 1 ? 99 : num,
          birthDate: `${rng.int(1991, 2008)}-${String(rng.int(1, 12)).padStart(2, '0')}-${String(rng.int(1, 28)).padStart(2, '0')}`,
          heightCm: pos === 'G' ? rng.int(184, 199) : rng.int(166, 194),
          foot: rng.chance(0.24) ? 'left' : rng.chance(0.05) ? 'both' : 'right',
          nationality: rng.chance(0.75)
            ? { code: country.code, name: country.name }
            : (() => {
                const c = rng.pick(COUNTRIES);
                return { code: c.code, name: c.name };
              })(),
          illustration: makeIllustration(rng),
          teamId: id,
          previousTeamId: null,
          joinedYear: rng.int(2019, 2026),
        };
        team.players.push(p);
        players.set(p.id, p);
        num++;
      }
    }
    teams.set(id, team);
    return team;
  };

  const leagueDefs: {
    country: string;
    name: string;
    short: string;
    tier: number;
    size: number;
    gender: Gender;
    dayWeights: number[];
    slots: string[];
    cup?: string;
  }[] = [
    {
      country: 'XA',
      name: 'Ligue Avalon',
      short: 'Avalon L1',
      tier: 1,
      size: 18,
      gender: 'men',
      dayWeights: [1, 4, 4, 0],
      slots: ['15:00', '17:00', '19:00', '21:00'],
      cup: "Coupe d'Avalonia",
    },
    {
      country: 'XB',
      name: 'Borealis Premier',
      short: 'BOR Premier',
      tier: 1,
      size: 20,
      gender: 'men',
      dayWeights: [0, 6, 3, 1],
      slots: ['12:30', '15:00', '17:30', '20:00'],
      cup: 'Borealis Cup',
    },
    {
      country: 'XC',
      name: 'Primera Caldera',
      short: 'Primera',
      tier: 2,
      size: 18,
      gender: 'men',
      dayWeights: [1, 3, 4, 1],
      slots: ['16:00', '18:30', '21:00'],
    },
    {
      country: 'XD',
      name: 'Dunmore Erste Liga',
      short: 'Erste Liga',
      tier: 2,
      size: 18,
      gender: 'men',
      dayWeights: [1, 5, 3, 0],
      slots: ['15:30', '18:30', '20:30'],
    },
    {
      country: 'XE',
      name: 'Estoria Serie Uno',
      short: 'Serie Uno',
      tier: 2,
      size: 20,
      gender: 'men',
      dayWeights: [1, 3, 5, 1],
      slots: ['12:30', '15:00', '18:00', '20:45'],
    },
    {
      country: 'XM',
      name: 'Campeonato Marisol',
      short: 'Marisol',
      tier: 3,
      size: 20,
      gender: 'men',
      dayWeights: [0, 4, 5, 1],
      slots: ['16:00', '18:30', '20:00'],
    },
    {
      country: 'XF',
      name: 'Fjordheim Ligaen',
      short: 'Ligaen',
      tier: 4,
      size: 16,
      gender: 'men',
      dayWeights: [0, 3, 5, 0],
      slots: ['14:00', '17:00', '19:15'],
    },
    {
      country: 'XH',
      name: 'Halvaria Pro Ligi',
      short: 'Pro Ligi',
      tier: 4,
      size: 18,
      gender: 'men',
      dayWeights: [1, 4, 3, 1],
      slots: ['14:30', '17:00', '20:00'],
    },
    {
      country: 'XK',
      name: 'Kestrel Pro League',
      short: 'KPL',
      tier: 5,
      size: 16,
      gender: 'men',
      dayWeights: [0, 4, 4, 0],
      slots: ['13:00', '15:00', '19:00'],
    },
    {
      country: 'XL',
      name: 'Lumen Super League',
      short: 'LSL',
      tier: 5,
      size: 16,
      gender: 'men',
      dayWeights: [1, 3, 4, 0],
      slots: ['15:30', '19:35'],
    },
    {
      country: 'XA',
      name: 'Avalon Division 2',
      short: 'Avalon D2',
      tier: 6,
      size: 16,
      gender: 'men',
      dayWeights: [3, 4, 0, 1],
      slots: ['19:00', '20:00'],
    },
    {
      country: 'XB',
      name: 'Borealis Women’s Super League',
      short: 'BWSL',
      tier: 3,
      size: 12,
      gender: 'women',
      dayWeights: [0, 2, 4, 0],
      slots: ['12:00', '14:30', '18:45'],
    },
    {
      country: 'XE',
      name: 'Estoria Serie Uno Femminile',
      short: 'Serie Uno F',
      tier: 4,
      size: 10,
      gender: 'women',
      dayWeights: [0, 3, 2, 0],
      slots: ['12:30', '15:00'],
    },
  ];

  const byCountry = new Map(COUNTRIES.map((c) => [c.code, c]));
  const leagueTeams = new Map<string, string[]>();

  for (const def of leagueDefs) {
    const country = byCountry.get(def.country)!;
    const ids: string[] = [];
    for (let i = 0; i < def.size; i++) ids.push(makeTeam(country, def.gender).id);
    const id = `c_demo_${def.short.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    leagueTeams.set(id, ids);
    competitions.push({
      id,
      name: def.name,
      shortName: def.short,
      type: 'league',
      gender: def.gender,
      country: { code: country.code, name: country.name },
      tier: def.tier,
      format: 'league',
      teamIds: ids,
      dayWeights: def.dayWeights,
      slots: def.slots,
      utcOffset: country.utcOffset,
    });
    if (def.cup) {
      competitions.push({
        id: `${id}_cup`,
        name: def.cup,
        shortName: def.cup,
        type: 'cup',
        gender: def.gender,
        country: { code: country.code, name: country.name },
        tier: 7,
        format: 'knockout',
        teamIds: ids.slice(0, 16),
        utcOffset: country.utcOffset,
        slots: ['18:00', '20:45'],
        roundWeeks: [9, 13, 17, 21],
        roundWeekday: 5,
      });
    }
  }

  // Carrière : un club précédent fictif pour une partie des joueurs.
  const allTeamIds = [...teams.keys()];
  for (const p of players.values()) {
    if (rng.chance(0.55)) {
      const prev = rng.pick(allTeamIds);
      if (prev !== p.teamId && teams.get(prev)!.gender === teams.get(p.teamId)!.gender) {
        p.previousTeamId = prev;
      }
    }
  }

  // Coupe continentale : les 16 équipes masculines les plus fortes.
  const strongest = [...teams.values()]
    .filter((t) => t.gender === 'men')
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 16)
    .map((t) => t.id);
  competitions.push({
    id: 'c_demo_continental_cup',
    name: 'Continental Champions Cup',
    shortName: 'CCC',
    type: 'international',
    gender: 'men',
    country: INTERNATIONAL,
    tier: 1,
    format: 'knockout',
    teamIds: strongest,
    utcOffset: 1,
    slots: ['18:45', '21:00'],
    roundWeeks: [8, 12, 16, 20],
    roundWeekday: 4,
  });

  // Vitrine : un match toutes les 40 minutes, 24 h/24, pour toujours avoir du direct en dev.
  competitions.push({
    id: 'c_demo_showcase',
    name: 'Showcase Cup',
    shortName: 'Showcase',
    type: 'cup',
    gender: 'men',
    country: INTERNATIONAL,
    tier: 8,
    format: 'showcase',
    teamIds: allTeamIds.filter((id) => teams.get(id)!.gender === 'men'),
    utcOffset: 0,
  });

  competitions.push({
    id: 'c_demo_friendlies',
    name: 'Matchs amicaux (charge)',
    shortName: 'Amicaux',
    type: 'friendly',
    gender: 'men',
    country: INTERNATIONAL,
    tier: 20,
    format: 'friendlies',
    teamIds: allTeamIds.filter((id) => teams.get(id)!.gender === 'men'),
    utcOffset: 0,
  });

  return { countries: COUNTRIES, teams, players, competitions };
}
