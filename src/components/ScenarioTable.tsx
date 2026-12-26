import type { GameFormat, PokerScenario, ScenarioSolution } from '../lib/pokerMath';
import { formatAmount } from '../lib/pokerMath';

interface ScenarioTableProps {
  scenario: PokerScenario;
  solution: ScenarioSolution;
  showHints: boolean;
  handNumber: number;
}

const DEFEND_TYPE_LABELS: Record<PokerScenario['type'], string> = {
  bet: 'Facing Bet',
  raise: 'Facing Raise',
  reraise: 'Facing Re-raise',
};

const BLUFF_TYPE_LABELS: Record<PokerScenario['type'], string> = {
  bet: 'Bluff Bet',
  raise: 'Bluff Raise',
  reraise: 'Bluff Re-raise',
};

function formatActionLabel(
  action: PokerScenario['actions'][number],
  format: GameFormat,
): string {
  const amt = formatAmount(action.amount, format);
  switch (action.action) {
    case 'bet':
      return `bets ${amt}`;
    case 'raise':
      return `raises to ${amt}`;
    case 'reraise':
      return `re-raises to ${amt}`;
  }
}

export function ScenarioTable({
  scenario,
  solution,
  showHints,
  handNumber,
}: ScenarioTableProps) {
  const fmt = (value: number) => formatAmount(value, scenario.format);
  const spotLabel =
    scenario.role === 'bluff'
      ? BLUFF_TYPE_LABELS[scenario.type]
      : DEFEND_TYPE_LABELS[scenario.type];

  const decisionActor = scenario.role === 'bluff' ? 'Hero · Bluff' : 'Hero · Decision';
  const decisionDetail =
    scenario.role === 'bluff' && scenario.proposedAction
      ? `${formatActionLabel(scenario.proposedAction, scenario.format)}?`
      : 'Call / Defend?';

  return (
    <section className="table-card" aria-label="Poker scenario">
      <div className="table-header">
        <div className="table-badges">
          <span className="badge badge-hand">Hand #{handNumber}</span>
          {scenario.stakesLabel && (
            <span className={`badge badge-stakes badge-format-${scenario.format}`}>
              {scenario.stakesLabel}
            </span>
          )}
          <span className="badge badge-street">{scenario.street}</span>
          <span
            className={`badge badge-type ${
              scenario.role === 'bluff' ? 'badge-role-bluff' : `badge-type-${scenario.type}`
            }`}
          >
            {spotLabel}
          </span>
        </div>
        <div className="starting-pot-pill">
          <span className="pot-label">Starting Pot</span>
          <span className="pot-value">{fmt(scenario.initialPot)}</span>
        </div>
      </div>

      <div className="action-timeline" role="list" aria-label="Action sequence">
        <div className="timeline-node timeline-pot" role="listitem">
          <span className="node-actor">Pot</span>
          <span className="node-detail">{fmt(scenario.initialPot)}</span>
        </div>

        {scenario.actions.map((step, index) => (
          <div className="timeline-segment" key={`${step.actor}-${step.action}-${index}`}>
            <span className="timeline-arrow" aria-hidden="true">
              →
            </span>
            <div
              className={`timeline-node ${
                step.actor === 'Hero' ? 'timeline-hero' : 'timeline-villain'
              }`}
              role="listitem"
            >
              <span className="node-actor">{step.actor}</span>
              <span className="node-detail">{formatActionLabel(step, scenario.format)}</span>
            </div>
          </div>
        ))}

        <div className="timeline-segment">
          <span className="timeline-arrow" aria-hidden="true">
            →
          </span>
          <div
            className={`timeline-node ${
              scenario.role === 'bluff' ? 'timeline-decision-bluff' : 'timeline-decision'
            }`}
            role="listitem"
          >
            <span className="node-actor">{decisionActor}</span>
            <span className="node-detail">{decisionDetail}</span>
          </div>
        </div>
      </div>

      {showHints && solution.role === 'defend' && (
        <div className="table-hints">
          <div className="hint-chip">
            <span className="hint-label">Current Pot</span>
            <span className="hint-value">{fmt(solution.potBeforeCall)}</span>
          </div>
          <div className="hint-chip">
            <span className="hint-label">To Call</span>
            <span className="hint-value">{fmt(solution.toCall)}</span>
          </div>
          <div className="hint-chip">
            <span className="hint-label">Villain Risks</span>
            <span className="hint-value">{fmt(solution.villainRisk)}</span>
          </div>
        </div>
      )}

      {showHints && solution.role === 'bluff' && (
        <div className="table-hints">
          <div className="hint-chip">
            <span className="hint-label">Pot to Win</span>
            <span className="hint-value">{fmt(solution.potBeforeHeroAction)}</span>
          </div>
          <div className="hint-chip">
            <span className="hint-label">Hero Risks</span>
            <span className="hint-value">{fmt(solution.heroRisk)}</span>
          </div>
          <div className="hint-chip">
            <span className="hint-label">Villain To Call</span>
            <span className="hint-value">{fmt(solution.villainToCall)}</span>
          </div>
        </div>
      )}
    </section>
  );
}
