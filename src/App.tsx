import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { MetricCard } from './components/MetricCard';
import { ScenarioTable } from './components/ScenarioTable';
import {
  evaluateAnswer,
  solveScenario,
  type AnswerEvaluation,
  type GameFormat,
  type RoleFilter,
  type ScenarioFilter,
} from './lib/pokerMath';
import { generateScenario } from './lib/scenarioGenerator';

interface MetricScore {
  correct: number;
  answered: number;
}

interface SessionStats {
  equity: MetricScore;
  mdf: MetricScore;
  foldEquity: MetricScore;
  bluffPct: MetricScore;
  streak: number;
  bestStreak: number;
}

const INITIAL_STATS: SessionStats = {
  equity: { correct: 0, answered: 0 },
  mdf: { correct: 0, answered: 0 },
  foldEquity: { correct: 0, answered: 0 },
  bluffPct: { correct: 0, answered: 0 },
  streak: 0,
  bestStreak: 0,
};

const TOLERANCE_PRESETS = [0.5, 1, 2, 3, 5];

const ROLE_OPTIONS: { value: RoleFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'defend', label: 'Defend' },
  { value: 'bluff', label: 'Bluff' },
];

const FILTER_OPTIONS: { value: ScenarioFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'bet', label: 'Bet' },
  { value: 'raise', label: 'Raise' },
  { value: 'reraise', label: 'Re-raise' },
];

const FORMAT_OPTIONS: { value: GameFormat; label: string }[] = [
  { value: 'cash-bb', label: 'Cash (BB)' },
  { value: 'cash-usd', label: 'Cash ($)' },
  { value: 'tournament', label: 'Tournament' },
];

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function formatScoreRate(score: MetricScore): string {
  if (score.answered === 0) return '—';
  return `${Math.round((score.correct / score.answered) * 100)}%`;
}

export function App() {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [filter, setFilter] = useState<ScenarioFilter>('all');
  const [format, setFormat] = useState<GameFormat>('cash-bb');
  const [tolerance, setTolerance] = useState<number>(2);
  const [toleranceInput, setToleranceInput] = useState<string>('2');
  const [showHints, setShowHints] = useState<boolean>(false);

  const [handNumber, setHandNumber] = useState<number>(1);
  const [scenario, setScenario] = useState(() => generateScenario('all', 'cash-bb', 'all'));

  const [equityValue, setEquityValue] = useState<number>(50);
  const [equityInput, setEquityInput] = useState<string>('50');
  const [equityEval, setEquityEval] = useState<AnswerEvaluation | null>(null);

  const [mdfValue, setMdfValue] = useState<number>(50);
  const [mdfInput, setMdfInput] = useState<string>('50');
  const [mdfEval, setMdfEval] = useState<AnswerEvaluation | null>(null);

  const [foldEqValue, setFoldEqValue] = useState<number>(50);
  const [foldEqInput, setFoldEqInput] = useState<string>('50');
  const [foldEqEval, setFoldEqEval] = useState<AnswerEvaluation | null>(null);

  const [bluffPctValue, setBluffPctValue] = useState<number>(50);
  const [bluffPctInput, setBluffPctInput] = useState<string>('50');
  const [bluffPctEval, setBluffPctEval] = useState<AnswerEvaluation | null>(null);

  const [stats, setStats] = useState<SessionStats>(INITIAL_STATS);

  const solution = useMemo(() => solveScenario(scenario), [scenario]);

  const loadNextHand = useCallback(
    (
      nextFilter: ScenarioFilter = filter,
      nextFormat: GameFormat = format,
      nextRole: RoleFilter = roleFilter,
    ) => {
      setScenario(generateScenario(nextFilter, nextFormat, nextRole));
      setHandNumber((n) => n + 1);
      setEquityValue(50);
      setEquityInput('50');
      setEquityEval(null);
      setMdfValue(50);
      setMdfInput('50');
      setMdfEval(null);
      setFoldEqValue(50);
      setFoldEqInput('50');
      setFoldEqEval(null);
      setBluffPctValue(50);
      setBluffPctInput('50');
      setBluffPctEval(null);
    },
    [filter, format, roleFilter],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (isEditable) return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        loadNextHand();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loadNextHand]);

  const handleRoleFilterChange = (nextRole: RoleFilter) => {
    setRoleFilter(nextRole);
    if (nextRole !== 'all' && scenario.role !== nextRole) {
      loadNextHand(filter, format, nextRole);
    }
  };

  const handleFilterChange = (nextFilter: ScenarioFilter) => {
    setFilter(nextFilter);
    if (nextFilter !== 'all' && scenario.type !== nextFilter) {
      loadNextHand(nextFilter, format, roleFilter);
    }
  };

  const handleFormatChange = (nextFormat: GameFormat) => {
    if (nextFormat === format) return;
    setFormat(nextFormat);
    loadNextHand(filter, nextFormat, roleFilter);
  };

  const handleTolerancePreset = (val: number) => {
    setTolerance(val);
    setToleranceInput(String(val));
  };

  const handleToleranceInputChange = (text: string) => {
    setToleranceInput(text);
    const parsed = Number(text.replace(',', '.'));
    if (text.trim() !== '' && !Number.isNaN(parsed) && parsed >= 0 && parsed <= 25) {
      setTolerance(parsed);
    }
  };

  const handleToleranceBlur = () => {
    const parsed = Number(toleranceInput.replace(',', '.'));
    if (Number.isNaN(parsed) || toleranceInput.trim() === '') {
      setToleranceInput(String(tolerance));
      return;
    }
    const clamped = clamp(parsed, 0, 25);
    setTolerance(clamped);
    setToleranceInput(String(clamped));
  };

  const handleEquitySlider = (val: number) => {
    setEquityValue(val);
    setEquityInput(String(val));
  };

  const handleEquityInputChange = (text: string) => {
    setEquityInput(text);
    const parsed = Number(text.replace(',', '.'));
    if (text.trim() !== '' && !Number.isNaN(parsed)) {
      setEquityValue(clamp(parsed, 0, 100));
    }
  };

  const handleEquityBlur = () => {
    const parsed = Number(equityInput.replace(',', '.'));
    if (Number.isNaN(parsed) || equityInput.trim() === '') {
      setEquityInput(String(equityValue));
      return;
    }
    const clamped = Math.round(clamp(parsed, 0, 100) * 10) / 10;
    setEquityValue(clamped);
    setEquityInput(String(clamped));
  };

  const handleMdfSlider = (val: number) => {
    setMdfValue(val);
    setMdfInput(String(val));
  };

  const handleMdfInputChange = (text: string) => {
    setMdfInput(text);
    const parsed = Number(text.replace(',', '.'));
    if (text.trim() !== '' && !Number.isNaN(parsed)) {
      setMdfValue(clamp(parsed, 0, 100));
    }
  };

  const handleMdfBlur = () => {
    const parsed = Number(mdfInput.replace(',', '.'));
    if (Number.isNaN(parsed) || mdfInput.trim() === '') {
      setMdfInput(String(mdfValue));
      return;
    }
    const clamped = Math.round(clamp(parsed, 0, 100) * 10) / 10;
    setMdfValue(clamped);
    setMdfInput(String(clamped));
  };

  const handleFoldEqSlider = (val: number) => {
    setFoldEqValue(val);
    setFoldEqInput(String(val));
  };

  const handleFoldEqInputChange = (text: string) => {
    setFoldEqInput(text);
    const parsed = Number(text.replace(',', '.'));
    if (text.trim() !== '' && !Number.isNaN(parsed)) {
      setFoldEqValue(clamp(parsed, 0, 100));
    }
  };

  const handleFoldEqBlur = () => {
    const parsed = Number(foldEqInput.replace(',', '.'));
    if (Number.isNaN(parsed) || foldEqInput.trim() === '') {
      setFoldEqInput(String(foldEqValue));
      return;
    }
    const clamped = Math.round(clamp(parsed, 0, 100) * 10) / 10;
    setFoldEqValue(clamped);
    setFoldEqInput(String(clamped));
  };

  const handleBluffPctSlider = (val: number) => {
    setBluffPctValue(val);
    setBluffPctInput(String(val));
  };

  const handleBluffPctInputChange = (text: string) => {
    setBluffPctInput(text);
    const parsed = Number(text.replace(',', '.'));
    if (text.trim() !== '' && !Number.isNaN(parsed)) {
      setBluffPctValue(clamp(parsed, 0, 100));
    }
  };

  const handleBluffPctBlur = () => {
    const parsed = Number(bluffPctInput.replace(',', '.'));
    if (Number.isNaN(parsed) || bluffPctInput.trim() === '') {
      setBluffPctInput(String(bluffPctValue));
      return;
    }
    const clamped = Math.round(clamp(parsed, 0, 100) * 10) / 10;
    setBluffPctValue(clamped);
    setBluffPctInput(String(clamped));
  };

  const recordAnswer = (
    metric: 'equity' | 'mdf' | 'foldEquity' | 'bluffPct',
    isCorrect: boolean,
  ) => {
    setStats((prev) => {
      const nextStreak = isCorrect ? prev.streak + 1 : 0;
      return {
        ...prev,
        [metric]: {
          correct: prev[metric].correct + (isCorrect ? 1 : 0),
          answered: prev[metric].answered + 1,
        },
        streak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
      };
    });
  };

  const handleEquitySubmit = () => {
    if (equityEval !== null || solution.role !== 'defend') return;
    const parsed = Number(equityInput.replace(',', '.'));
    const guess = clamp(Number.isNaN(parsed) ? equityValue : parsed, 0, 100);
    setEquityValue(guess);
    setEquityInput(String(guess));
    const result = evaluateAnswer(guess, solution.requiredEquity, tolerance);
    setEquityEval(result);
    recordAnswer('equity', result.isCorrect);
  };

  const handleMdfSubmit = () => {
    if (mdfEval !== null || solution.role !== 'defend') return;
    const parsed = Number(mdfInput.replace(',', '.'));
    const guess = clamp(Number.isNaN(parsed) ? mdfValue : parsed, 0, 100);
    setMdfValue(guess);
    setMdfInput(String(guess));
    const result = evaluateAnswer(guess, solution.mdf, tolerance);
    setMdfEval(result);
    recordAnswer('mdf', result.isCorrect);
  };

  const handleFoldEqSubmit = () => {
    if (foldEqEval !== null || solution.role !== 'bluff') return;
    const parsed = Number(foldEqInput.replace(',', '.'));
    const guess = clamp(Number.isNaN(parsed) ? foldEqValue : parsed, 0, 100);
    setFoldEqValue(guess);
    setFoldEqInput(String(guess));
    const result = evaluateAnswer(guess, solution.requiredFoldEquity, tolerance);
    setFoldEqEval(result);
    recordAnswer('foldEquity', result.isCorrect);
  };

  const handleBluffPctSubmit = () => {
    if (bluffPctEval !== null || solution.role !== 'bluff') return;
    const parsed = Number(bluffPctInput.replace(',', '.'));
    const guess = clamp(Number.isNaN(parsed) ? bluffPctValue : parsed, 0, 100);
    setBluffPctValue(guess);
    setBluffPctInput(String(guess));
    const result = evaluateAnswer(guess, solution.optimalBluffPercent, tolerance);
    setBluffPctEval(result);
    recordAnswer('bluffPct', result.isCorrect);
  };

  const totalScore: MetricScore = {
    correct:
      stats.equity.correct +
      stats.mdf.correct +
      stats.foldEquity.correct +
      stats.bluffPct.correct,
    answered:
      stats.equity.answered +
      stats.mdf.answered +
      stats.foldEquity.answered +
      stats.bluffPct.answered,
  };

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">
            ♠
          </span>
          <div>
            <h1 className="brand-title">Poker Odds &amp; MDF Trainer</h1>
            <p className="brand-sub">Required equity, MDF &amp; bluff fold equity</p>
          </div>
        </div>

        <div className="scoreboard" aria-label="Session score">
          <div className="score-pill">
            <span className="score-label">Equity</span>
            <span className="score-value">
              {stats.equity.correct}/{stats.equity.answered}
              <small>{formatScoreRate(stats.equity)}</small>
            </span>
          </div>
          <div className="score-pill">
            <span className="score-label">MDF</span>
            <span className="score-value">
              {stats.mdf.correct}/{stats.mdf.answered}
              <small>{formatScoreRate(stats.mdf)}</small>
            </span>
          </div>
          <div className="score-pill">
            <span className="score-label">Fold Eq</span>
            <span className="score-value">
              {stats.foldEquity.correct}/{stats.foldEquity.answered}
              <small>{formatScoreRate(stats.foldEquity)}</small>
            </span>
          </div>
          <div className="score-pill">
            <span className="score-label">Bluff %</span>
            <span className="score-value">
              {stats.bluffPct.correct}/{stats.bluffPct.answered}
              <small>{formatScoreRate(stats.bluffPct)}</small>
            </span>
          </div>
          <div className="score-pill score-pill-total">
            <span className="score-label">Total</span>
            <span className="score-value">
              {totalScore.correct}/{totalScore.answered}
              <small>{formatScoreRate(totalScore)}</small>
            </span>
          </div>
          {stats.streak >= 2 && (
            <div className="streak-badge" title={`Best streak: ${stats.bestStreak}`}>
              🔥 {stats.streak}
            </div>
          )}
          <button
            type="button"
            className="btn-reset"
            onClick={() => setStats(INITIAL_STATS)}
            disabled={totalScore.answered === 0}
            title="Reset session score"
          >
            Reset
          </button>
        </div>
      </header>

      <section className="controls-bar" aria-label="Trainer settings">
        <div className="control-group">
          <span className="control-label">Format</span>
          <div className="segmented" role="group" aria-label="Game format">
            {FORMAT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`seg-btn ${format === opt.value ? 'seg-active' : ''}`}
                onClick={() => handleFormatChange(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <span className="control-label">Spot</span>
          <div className="segmented" role="group" aria-label="Hero role filter">
            {ROLE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`seg-btn ${roleFilter === opt.value ? 'seg-active' : ''}`}
                onClick={() => handleRoleFilterChange(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <span className="control-label">Action</span>
          <div className="segmented" role="group" aria-label="Scenario type filter">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`seg-btn ${filter === opt.value ? 'seg-active' : ''}`}
                onClick={() => handleFilterChange(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <span className="control-label">Tolerance</span>
          <div className="tolerance-controls">
            <div className="segmented" role="group" aria-label="Tolerance presets">
              {TOLERANCE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`seg-btn ${tolerance === preset ? 'seg-active' : ''}`}
                  onClick={() => handleTolerancePreset(preset)}
                >
                  ±{preset}%
                </button>
              ))}
            </div>
            <div className="tolerance-custom">
              <span className="tol-prefix">±</span>
              <input
                type="text"
                inputMode="decimal"
                className="tol-input"
                aria-label="Custom tolerance percentage"
                value={toleranceInput}
                onFocus={(e) => e.currentTarget.select()}
                onInput={(e) => handleToleranceInputChange(e.currentTarget.value)}
                onBlur={handleToleranceBlur}
              />
              <span className="tol-suffix">%</span>
            </div>
          </div>
        </div>

        <label className="hints-toggle">
          <input
            type="checkbox"
            checked={showHints}
            onChange={(e) => setShowHints(e.currentTarget.checked)}
          />
          <span>Show pot hints</span>
        </label>
      </section>

      <main className="trainer-main">
        <ScenarioTable
          scenario={scenario}
          solution={solution}
          showHints={showHints}
          handNumber={handNumber}
        />

        {solution.role === 'defend' ? (
          <div className="metrics-grid">
            <MetricCard
              id="equity"
              title="Required Equity"
              subtitle="Pot odds needed to call profitably"
              accent="emerald"
              value={equityValue}
              inputText={equityInput}
              onSliderChange={handleEquitySlider}
              onInputChange={handleEquityInputChange}
              onInputBlur={handleEquityBlur}
              onSubmit={handleEquitySubmit}
              evaluation={equityEval}
              formulaLabel="To Call / Final Pot"
              formula={solution.equityFormula}
            />

            <MetricCard
              id="mdf"
              title="MDF"
              subtitle="Minimum defense frequency vs. Villain's aggression"
              accent="sky"
              value={mdfValue}
              inputText={mdfInput}
              onSliderChange={handleMdfSlider}
              onInputChange={handleMdfInputChange}
              onInputBlur={handleMdfBlur}
              onSubmit={handleMdfSubmit}
              evaluation={mdfEval}
              formulaLabel="Pot Before Villain Action / (Pot + Villain Risk)"
              formula={solution.mdfFormula}
            />
          </div>
        ) : (
          <div className="metrics-grid">
            <MetricCard
              id="foldEquity"
              title="Required Fold Equity (α)"
              subtitle="How often Villain must fold for a pure bluff to break even"
              accent="amber"
              value={foldEqValue}
              inputText={foldEqInput}
              onSliderChange={handleFoldEqSlider}
              onInputChange={handleFoldEqInputChange}
              onInputBlur={handleFoldEqBlur}
              onSubmit={handleFoldEqSubmit}
              evaluation={foldEqEval}
              formulaLabel="Hero Risk / (Pot Before Action + Hero Risk)"
              formula={solution.foldEquityFormula}
            />

            <MetricCard
              id="bluffPct"
              title="Optimal Bluff %"
              subtitle="Share of bluffs in Hero's range to make Villain indifferent"
              accent="violet"
              value={bluffPctValue}
              inputText={bluffPctInput}
              onSliderChange={handleBluffPctSlider}
              onInputChange={handleBluffPctInputChange}
              onInputBlur={handleBluffPctBlur}
              onSubmit={handleBluffPctSubmit}
              evaluation={bluffPctEval}
              formulaLabel="Villain To Call / Final Pot After Call"
              formula={solution.optimalBluffFormula}
            />
          </div>
        )}

        <div className="footer-actions">
          <p className="shortcut-hint">
            Tip: Press <kbd>Enter</kbd> in an input to answer, or <kbd>N</kbd> for next hand.
            Unanswered metrics are skipped without affecting your score.
          </p>
          <button type="button" className="btn btn-next" onClick={() => loadNextHand()}>
            Next Hand →
          </button>
        </div>
      </main>
    </div>
  );
}

export default App;
