import type {
  GameFormat,
  HeroRole,
  PokerScenario,
  RoleFilter,
  ScenarioFilter,
  ScenarioType,
  Street,
} from './pokerMath';

const STREETS: Street[] = ['Flop', 'Turn', 'River'];
const SCENARIO_TYPES: ScenarioType[] = ['bet', 'raise', 'reraise'];
const HERO_ROLES: HeroRole[] = ['defend', 'bluff'];

interface StakeProfile {
  bigBlind: number;
  step: number;
  label: string;
}

const CASH_USD_STAKES: StakeProfile[] = [
  { bigBlind: 1, step: 0.5, label: '$0.50 / $1' },
  { bigBlind: 2, step: 1, label: '$1 / $2' },
  { bigBlind: 5, step: 1, label: '$2 / $5' },
  { bigBlind: 10, step: 5, label: '$5 / $10' },
];

const TOURNAMENT_BLINDS: StakeProfile[] = [
  { bigBlind: 200, step: 50, label: 'Blinds 100 / 200' },
  { bigBlind: 600, step: 100, label: 'Blinds 300 / 600' },
  { bigBlind: 1000, step: 100, label: 'Blinds 500 / 1,000' },
  { bigBlind: 2000, step: 500, label: 'Blinds 1,000 / 2,000' },
  { bigBlind: 5000, step: 1000, label: 'Blinds 2,500 / 5,000' },
  { bigBlind: 10000, step: 2500, label: 'Blinds 5,000 / 10,000' },
  { bigBlind: 20000, step: 5000, label: 'Blinds 10,000 / 20,000' },
];

function randBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function roundToStep(value: number, step: number): number {
  const rounded = Math.round(value / step) * step;
  const clamped = Math.max(step, rounded);
  return Math.round(clamped * 100) / 100;
}

function pickStakeProfile(format: GameFormat): StakeProfile {
  switch (format) {
    case 'cash-bb':
      return { bigBlind: 1, step: 0.5, label: 'Cash · BB' };
    case 'cash-usd':
      return pickRandom(CASH_USD_STAKES);
    case 'tournament':
      return pickRandom(TOURNAMENT_BLINDS);
  }
}

function getEffectiveStep(format: GameFormat, profile: StakeProfile, potInBB: number): number {
  if (format === 'cash-bb') {
    return potInBB < 20 ? 0.5 : 1;
  }
  return profile.step;
}

function generateInitialPotInBB(street: Street): number {
  switch (street) {
    case 'Flop':
      return randBetween(4.5, 18);
    case 'Turn':
      return randBetween(8, 34);
    case 'River':
      return randBetween(12, 60);
  }
}

function generateBetScenario(
  id: string,
  street: Street,
  format: GameFormat,
  profile: StakeProfile,
  role: HeroRole,
): PokerScenario {
  const potBB = generateInitialPotInBB(street);
  const step = getEffectiveStep(format, profile, potBB);
  const initialPot = roundToStep(potBB * profile.bigBlind, step);

  const sizingBuckets: [number, number][] = [
    [0.25, 0.4],
    [0.45, 0.75],
    [0.75, 1.15],
    [1.2, 2.0],
  ];
  const [minFrac, maxFrac] = pickRandom(sizingBuckets);
  const bet = roundToStep(initialPot * randBetween(minFrac, maxFrac), step);

  if (role === 'bluff') {
    return {
      id,
      role: 'bluff',
      type: 'bet',
      format,
      stakesLabel: profile.label,
      street,
      initialPot,
      actions: [],
      proposedAction: { actor: 'Hero', action: 'bet', amount: bet },
      heroInvested: bet,
      villainInvested: 0,
      aggressorPreviousInvested: 0,
    };
  }

  return {
    id,
    role: 'defend',
    type: 'bet',
    format,
    stakesLabel: profile.label,
    street,
    initialPot,
    actions: [{ actor: 'Villain', action: 'bet', amount: bet }],
    heroInvested: 0,
    villainInvested: bet,
    aggressorPreviousInvested: 0,
  };
}

function generateRaiseScenario(
  id: string,
  street: Street,
  format: GameFormat,
  profile: StakeProfile,
  role: HeroRole,
): PokerScenario {
  const potBB = generateInitialPotInBB(street);
  const step = getEffectiveStep(format, profile, potBB);
  const initialPot = roundToStep(potBB * profile.bigBlind, step);

  const firstBet = roundToStep(initialPot * randBetween(0.3, 0.9), step);
  const minRaise = firstBet * 2;
  const raiseTo = Math.max(minRaise, roundToStep(firstBet * randBetween(2.2, 4.2), step));

  if (role === 'bluff') {
    return {
      id,
      role: 'bluff',
      type: 'raise',
      format,
      stakesLabel: profile.label,
      street,
      initialPot,
      actions: [{ actor: 'Villain', action: 'bet', amount: firstBet }],
      proposedAction: { actor: 'Hero', action: 'raise', amount: raiseTo },
      heroInvested: raiseTo,
      villainInvested: firstBet,
      aggressorPreviousInvested: 0,
    };
  }

  return {
    id,
    role: 'defend',
    type: 'raise',
    format,
    stakesLabel: profile.label,
    street,
    initialPot,
    actions: [
      { actor: 'Hero', action: 'bet', amount: firstBet },
      { actor: 'Villain', action: 'raise', amount: raiseTo },
    ],
    heroInvested: firstBet,
    villainInvested: raiseTo,
    aggressorPreviousInvested: 0,
  };
}

function generateReraiseScenario(
  id: string,
  street: Street,
  format: GameFormat,
  profile: StakeProfile,
  role: HeroRole,
): PokerScenario {
  const potBB = generateInitialPotInBB(street);
  const step = getEffectiveStep(format, profile, potBB);
  const initialPot = roundToStep(potBB * profile.bigBlind, step);

  const firstBet = roundToStep(initialPot * randBetween(0.25, 0.75), step);
  const minRaise = firstBet * 2;
  const raiseTo = Math.max(minRaise, roundToStep(firstBet * randBetween(2.3, 3.5), step));

  const raiseIncrement = raiseTo - firstBet;
  const minReraise = raiseTo + raiseIncrement;
  const reraiseStep = format === 'cash-bb' ? 1 : step;
  const reraiseTo = Math.max(
    minReraise,
    roundToStep(raiseTo + raiseIncrement * randBetween(1.2, 2.8), reraiseStep),
  );

  if (role === 'bluff') {
    return {
      id,
      role: 'bluff',
      type: 'reraise',
      format,
      stakesLabel: profile.label,
      street,
      initialPot,
      actions: [
        { actor: 'Hero', action: 'bet', amount: firstBet },
        { actor: 'Villain', action: 'raise', amount: raiseTo },
      ],
      proposedAction: { actor: 'Hero', action: 'reraise', amount: reraiseTo },
      heroInvested: reraiseTo,
      villainInvested: raiseTo,
      aggressorPreviousInvested: firstBet,
    };
  }

  return {
    id,
    role: 'defend',
    type: 'reraise',
    format,
    stakesLabel: profile.label,
    street,
    initialPot,
    actions: [
      { actor: 'Villain', action: 'bet', amount: firstBet },
      { actor: 'Hero', action: 'raise', amount: raiseTo },
      { actor: 'Villain', action: 'reraise', amount: reraiseTo },
    ],
    heroInvested: raiseTo,
    villainInvested: reraiseTo,
    aggressorPreviousInvested: firstBet,
  };
}

let scenarioCounter = 0;

export function generateScenario(
  filter: ScenarioFilter = 'all',
  format: GameFormat = 'cash-bb',
  roleFilter: RoleFilter = 'all',
): PokerScenario {
  scenarioCounter += 1;
  const id = `hand-${Date.now()}-${scenarioCounter}`;
  const type: ScenarioType = filter === 'all' ? pickRandom(SCENARIO_TYPES) : filter;
  const role: HeroRole = roleFilter === 'all' ? pickRandom(HERO_ROLES) : roleFilter;
  const street = pickRandom(STREETS);
  const profile = pickStakeProfile(format);

  switch (type) {
    case 'bet':
      return generateBetScenario(id, street, format, profile, role);
    case 'raise':
      return generateRaiseScenario(id, street, format, profile, role);
    case 'reraise':
      return generateReraiseScenario(id, street, format, profile, role);
  }
}
