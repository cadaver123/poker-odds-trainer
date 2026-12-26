import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateAnswer,
  formatAmount,
  solveScenario,
  type GameFormat,
  type HeroRole,
  type PokerScenario,
} from './pokerMath.ts';
import { generateScenario } from './scenarioGenerator.ts';

describe('formatAmount', () => {
  it('formats amounts for Cash (BB), Cash ($), and Tournament', () => {
    assert.equal(formatAmount(12, 'cash-bb'), '12 BB');
    assert.equal(formatAmount(4.5, 'cash-bb'), '4.5 BB');
    assert.equal(formatAmount(25, 'cash-usd'), '$25');
    assert.equal(formatAmount(12.5, 'cash-usd'), '$12.50');
    assert.equal(formatAmount(14500, 'tournament'), '14,500');
  });
});

describe('solveScenario (defend)', () => {
  it('computes required equity and MDF for a pot-sized bet', () => {
    const scenario: PokerScenario = {
      id: 'bet-pot',
      role: 'defend',
      type: 'bet',
      format: 'cash-bb',
      street: 'Flop',
      initialPot: 10,
      actions: [{ actor: 'Villain', action: 'bet', amount: 10 }],
      heroInvested: 0,
      villainInvested: 10,
      aggressorPreviousInvested: 0,
    };

    const sol = solveScenario(scenario);
    assert.equal(sol.role, 'defend');
    assert.equal(sol.toCall, 10);
    assert.equal(sol.potBeforeCall, 20);
    assert.equal(sol.finalPot, 30);
    assert.ok(Math.abs(sol.requiredEquity - 33.333333) < 1e-4);
    assert.equal(sol.potBeforeVillainAction, 10);
    assert.equal(sol.villainRisk, 10);
    assert.equal(sol.mdf, 50);
  });

  it('computes required equity and MDF when facing a raise', () => {
    const scenario: PokerScenario = {
      id: 'raise-1',
      role: 'defend',
      type: 'raise',
      format: 'cash-bb',
      street: 'Flop',
      initialPot: 10,
      actions: [
        { actor: 'Hero', action: 'bet', amount: 5 },
        { actor: 'Villain', action: 'raise', amount: 15 },
      ],
      heroInvested: 5,
      villainInvested: 15,
      aggressorPreviousInvested: 0,
    };

    const sol = solveScenario(scenario);
    assert.equal(sol.role, 'defend');
    assert.equal(sol.toCall, 10);
    assert.equal(sol.potBeforeCall, 30);
    assert.equal(sol.finalPot, 40);
    assert.equal(sol.requiredEquity, 25);
    assert.equal(sol.potBeforeVillainAction, 15);
    assert.equal(sol.villainRisk, 15);
    assert.equal(sol.mdf, 50);
  });

  it('computes required equity and MDF when facing a re-raise in tournament chips', () => {
    const scenario: PokerScenario = {
      id: 'reraise-mtt',
      role: 'defend',
      type: 'reraise',
      format: 'tournament',
      street: 'River',
      initialPot: 10000,
      actions: [
        { actor: 'Villain', action: 'bet', amount: 5000 },
        { actor: 'Hero', action: 'raise', amount: 15000 },
        { actor: 'Villain', action: 'reraise', amount: 45000 },
      ],
      heroInvested: 15000,
      villainInvested: 45000,
      aggressorPreviousInvested: 5000,
    };

    const sol = solveScenario(scenario);
    assert.equal(sol.role, 'defend');
    assert.equal(sol.toCall, 30000);
    assert.equal(sol.potBeforeCall, 70000);
    assert.equal(sol.finalPot, 100000);
    assert.equal(sol.requiredEquity, 30);
    assert.equal(sol.potBeforeVillainAction, 30000);
    assert.equal(sol.villainRisk, 40000);
    assert.ok(Math.abs(sol.mdf - (30 / 70) * 100) < 1e-4);
    assert.ok(sol.equityFormula.includes('30,000'));
  });
});

describe('solveScenario (bluff / required fold equity)', () => {
  it('computes required fold equity for a half-pot bluff bet', () => {
    // Pot 10, Hero bets 5 => 5 / (10 + 5) = 33.33%
    const scenario: PokerScenario = {
      id: 'bluff-bet',
      role: 'bluff',
      type: 'bet',
      format: 'cash-bb',
      street: 'Flop',
      initialPot: 10,
      actions: [],
      proposedAction: { actor: 'Hero', action: 'bet', amount: 5 },
      heroInvested: 5,
      villainInvested: 0,
      aggressorPreviousInvested: 0,
    };

    const sol = solveScenario(scenario);
    assert.equal(sol.role, 'bluff');
    assert.equal(sol.potBeforeHeroAction, 10);
    assert.equal(sol.heroRisk, 5);
    assert.ok(Math.abs(sol.requiredFoldEquity - 33.333333) < 1e-4);
    assert.equal(sol.villainToCall, 5);
    assert.equal(sol.finalPotAfterCall, 20);
    assert.equal(sol.optimalBluffPercent, 25);
    assert.equal(sol.valueToBluffRatio, 3);
  });

  it('computes required fold equity for a bluff raise', () => {
    // Pot 10, Villain bets 5, Hero raises to 15 => Risk 15, Pot before 15 => 50%
    const scenario: PokerScenario = {
      id: 'bluff-raise',
      role: 'bluff',
      type: 'raise',
      format: 'cash-usd',
      street: 'Turn',
      initialPot: 10,
      actions: [{ actor: 'Villain', action: 'bet', amount: 5 }],
      proposedAction: { actor: 'Hero', action: 'raise', amount: 15 },
      heroInvested: 15,
      villainInvested: 5,
      aggressorPreviousInvested: 0,
    };

    const sol = solveScenario(scenario);
    assert.equal(sol.role, 'bluff');
    assert.equal(sol.potBeforeHeroAction, 15);
    assert.equal(sol.heroRisk, 15);
    assert.equal(sol.requiredFoldEquity, 50);
    assert.ok(sol.foldEquityFormula.includes('$15'));
    assert.equal(sol.villainToCall, 10);
    assert.equal(sol.finalPotAfterCall, 40);
    assert.equal(sol.optimalBluffPercent, 25);
    assert.equal(sol.valueToBluffRatio, 3);
  });

  it('computes required fold equity for a bluff re-raise (accounting for sunk cost)', () => {
    // Pot 10, Hero bets 5, Villain raises to 15, Hero re-raises to 45
    // Pot before Hero's 3-bet = 10 + 5 + 15 = 30
    // Hero's additional risk = 45 - 5 = 40
    // Required Fold Equity = 40 / (30 + 40) = 40 / 70 = 57.1429%
    const scenario: PokerScenario = {
      id: 'bluff-reraise',
      role: 'bluff',
      type: 'reraise',
      format: 'cash-bb',
      street: 'River',
      initialPot: 10,
      actions: [
        { actor: 'Hero', action: 'bet', amount: 5 },
        { actor: 'Villain', action: 'raise', amount: 15 },
      ],
      proposedAction: { actor: 'Hero', action: 'reraise', amount: 45 },
      heroInvested: 45,
      villainInvested: 15,
      aggressorPreviousInvested: 5,
    };

    const sol = solveScenario(scenario);
    assert.equal(sol.role, 'bluff');
    assert.equal(sol.potBeforeHeroAction, 30);
    assert.equal(sol.heroRisk, 40);
    assert.ok(Math.abs(sol.requiredFoldEquity - (40 / 70) * 100) < 1e-4);
    assert.equal(sol.villainToCall, 30);
    assert.equal(sol.finalPotAfterCall, 100);
    assert.equal(sol.optimalBluffPercent, 30);
    assert.ok(Math.abs(sol.valueToBluffRatio - 70 / 30) < 1e-4);
  });
});

describe('evaluateAnswer', () => {
  it('accepts guesses within tolerance inclusive of boundary', () => {
    assert.equal(evaluateAnswer(27, 25, 2).isCorrect, true);
    assert.equal(evaluateAnswer(23, 25, 2).isCorrect, true);
    assert.equal(evaluateAnswer(27.01, 25, 2).isCorrect, false);
  });
});

describe('generateScenario', () => {
  it('generates legal poker sizings across all roles, formats, and scenario types', () => {
    const formats: GameFormat[] = ['cash-bb', 'cash-usd', 'tournament'];
    const roles: HeroRole[] = ['defend', 'bluff'];

    for (const role of roles) {
      for (const format of formats) {
        for (const filter of ['bet', 'raise', 'reraise'] as const) {
          for (let i = 0; i < 20; i++) {
            const sc = generateScenario(filter, format, role);
            assert.equal(sc.role, role);
            assert.equal(sc.type, filter);
            assert.equal(sc.format, format);
            const sol = solveScenario(sc);

            if (sol.role === 'defend') {
              assert.ok(sol.toCall > 0);
              assert.ok(sol.requiredEquity > 0 && sol.requiredEquity < 50);
              assert.ok(sol.mdf > 0 && sol.mdf < 100);
            } else {
              assert.ok(sc.proposedAction !== undefined);
              assert.ok(sol.heroRisk > 0);
              assert.ok(sol.requiredFoldEquity > 0 && sol.requiredFoldEquity < 100);
              assert.ok(sol.optimalBluffPercent > 0 && sol.optimalBluffPercent < 50);
            }
          }
        }
      }
    }
  });
});
