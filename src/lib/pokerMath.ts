export type ScenarioType = 'bet' | 'raise' | 'reraise';
export type ScenarioFilter = 'all' | ScenarioType;
export type HeroRole = 'defend' | 'bluff';
export type RoleFilter = 'all' | HeroRole;
export type GameFormat = 'cash-bb' | 'cash-usd' | 'tournament';
export type Street = 'Flop' | 'Turn' | 'River';

export interface ActionStep {
  actor: 'Hero' | 'Villain';
  action: 'bet' | 'raise' | 'reraise';
  amount: number;
}

export interface PokerScenario {
  id: string;
  role: HeroRole;
  type: ScenarioType;
  format: GameFormat;
  stakesLabel?: string;
  street: Street;
  initialPot: number;
  /** Completed actions prior to Hero's decision. */
  actions: ActionStep[];
  /** Proposed aggressive action when role === 'bluff'. */
  proposedAction?: ActionStep;
  heroInvested: number;
  villainInvested: number;
  /** Prior street investment of the final aggressor (Villain for defend, Hero for bluff). */
  aggressorPreviousInvested: number;
}

export interface DefendSolution {
  role: 'defend';
  toCall: number;
  potBeforeCall: number;
  finalPot: number;
  requiredEquity: number;
  potBeforeVillainAction: number;
  villainRisk: number;
  mdf: number;
  equityFormula: string;
  mdfFormula: string;
}

export interface BluffSolution {
  role: 'bluff';
  potBeforeHeroAction: number;
  heroRisk: number;
  totalRiskReward: number;
  requiredFoldEquity: number;
  foldEquityFormula: string;
  villainToCall: number;
  potAfterHeroAction: number;
  finalPotAfterCall: number;
  optimalBluffPercent: number;
  valueToBluffRatio: number;
  optimalBluffFormula: string;
}

export type ScenarioSolution = DefendSolution | BluffSolution;

export interface AnswerEvaluation {
  guess: number;
  actual: number;
  diff: number;
  absDiff: number;
  tolerance: number;
  isCorrect: boolean;
}

export function formatBB(value: number): string {
  return Number.isInteger(value) ? `${value}` : value.toFixed(1);
}

export function formatAmount(value: number, format: GameFormat): string {
  switch (format) {
    case 'cash-bb':
      return `${formatBB(value)} BB`;
    case 'cash-usd': {
      const formatted = Number.isInteger(value)
        ? value.toLocaleString('en-US')
        : value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return `$${formatted}`;
    }
    case 'tournament':
      return Math.round(value).toLocaleString('en-US');
  }
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function solveScenario(scenario: PokerScenario): ScenarioSolution {
  const {
    role,
    initialPot,
    heroInvested,
    villainInvested,
    aggressorPreviousInvested,
    format,
  } = scenario;
  const fmt = (v: number) => formatAmount(v, format);

  if (role === 'bluff') {
    const potBeforeHeroAction = roundToPrecision(
      initialPot + villainInvested + aggressorPreviousInvested,
      4,
    );
    const heroRisk = roundToPrecision(heroInvested - aggressorPreviousInvested, 4);
    const totalRiskReward = roundToPrecision(potBeforeHeroAction + heroRisk, 4);
    const requiredFoldEquity = (heroRisk / totalRiskReward) * 100;

    const foldEquityFormula = `${fmt(heroRisk)} / (${fmt(potBeforeHeroAction)} + ${fmt(heroRisk)}) = ${fmt(heroRisk)} / ${fmt(totalRiskReward)} = ${requiredFoldEquity.toFixed(2)}%`;

    const villainToCall = roundToPrecision(heroInvested - villainInvested, 4);
    const potAfterHeroAction = roundToPrecision(initialPot + heroInvested + villainInvested, 4);
    const finalPotAfterCall = roundToPrecision(potAfterHeroAction + villainToCall, 4);
    const optimalBluffPercent = (villainToCall / finalPotAfterCall) * 100;
    const valueToBluffRatio = potAfterHeroAction / villainToCall;

    const optimalBluffFormula = `${fmt(villainToCall)} / (${fmt(potAfterHeroAction)} + ${fmt(villainToCall)}) = ${fmt(villainToCall)} / ${fmt(finalPotAfterCall)} = ${optimalBluffPercent.toFixed(2)}% (${valueToBluffRatio.toFixed(1)}:1 value:bluff)`;

    return {
      role: 'bluff',
      potBeforeHeroAction,
      heroRisk,
      totalRiskReward,
      requiredFoldEquity,
      foldEquityFormula,
      villainToCall,
      potAfterHeroAction,
      finalPotAfterCall,
      optimalBluffPercent,
      valueToBluffRatio,
      optimalBluffFormula,
    };
  }

  const toCall = roundToPrecision(villainInvested - heroInvested, 4);
  const potBeforeCall = roundToPrecision(initialPot + heroInvested + villainInvested, 4);
  const finalPot = roundToPrecision(potBeforeCall + toCall, 4);
  const requiredEquity = (toCall / finalPot) * 100;

  const potBeforeVillainAction = roundToPrecision(
    initialPot + heroInvested + aggressorPreviousInvested,
    4,
  );
  const villainRisk = roundToPrecision(villainInvested - aggressorPreviousInvested, 4);
  const mdf = (potBeforeVillainAction / (potBeforeVillainAction + villainRisk)) * 100;

  const equityFormula = `${fmt(toCall)} / (${fmt(potBeforeCall)} + ${fmt(toCall)}) = ${fmt(toCall)} / ${fmt(finalPot)} = ${requiredEquity.toFixed(2)}%`;

  const mdfFormula = `${fmt(potBeforeVillainAction)} / (${fmt(potBeforeVillainAction)} + ${fmt(villainRisk)}) = ${fmt(potBeforeVillainAction)} / ${fmt(potBeforeCall)} = ${mdf.toFixed(2)}%`;

  return {
    role: 'defend',
    toCall,
    potBeforeCall,
    finalPot,
    requiredEquity,
    potBeforeVillainAction,
    villainRisk,
    mdf,
    equityFormula,
    mdfFormula,
  };
}

export function evaluateAnswer(
  guess: number,
  actual: number,
  tolerance: number,
): AnswerEvaluation {
  const diff = guess - actual;
  const absDiff = Math.abs(diff);
  const isCorrect = absDiff <= tolerance + 1e-9;

  return {
    guess,
    actual,
    diff,
    absDiff,
    tolerance,
    isCorrect,
  };
}

function roundToPrecision(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
