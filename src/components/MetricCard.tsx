import type { CSSProperties, TargetedSubmitEvent } from 'preact';
import type { AnswerEvaluation } from '../lib/pokerMath';

interface MetricCardProps {
  id: 'equity' | 'mdf' | 'foldEquity' | 'bluffPct';
  title: string;
  subtitle: string;
  accent: 'emerald' | 'sky' | 'amber' | 'violet';
  value: number;
  inputText: string;
  onSliderChange: (val: number) => void;
  onInputChange: (text: string) => void;
  onInputBlur: () => void;
  onSubmit: () => void;
  evaluation: AnswerEvaluation | null;
  formula: string;
  formulaLabel: string;
}

export function MetricCard({
  id,
  title,
  subtitle,
  accent,
  value,
  inputText,
  onSliderChange,
  onInputChange,
  onInputBlur,
  onSubmit,
  evaluation,
  formula,
  formulaLabel,
}: MetricCardProps) {
  const isAnswered = evaluation !== null;
  const parsed = Number(inputText.replace(',', '.'));
  const isValidInput = inputText.trim() !== '' && !Number.isNaN(parsed) && parsed >= 0 && parsed <= 100;

  const handleSubmit = (e: TargetedSubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isAnswered && isValidInput) {
      onSubmit();
    }
  };

  // Visual accuracy bar bounds
  const bandLeft = evaluation ? Math.max(0, evaluation.actual - evaluation.tolerance) : 0;
  const bandRight = evaluation ? Math.min(100, evaluation.actual + evaluation.tolerance) : 0;
  const bandWidth = Math.max(0.8, bandRight - bandLeft);

  return (
    <form
      className={`metric-card metric-${accent} ${
        evaluation ? (evaluation.isCorrect ? 'metric-correct' : 'metric-incorrect') : ''
      }`}
      onSubmit={handleSubmit}
    >
      <div className="metric-header">
        <div>
          <h2 className="metric-title">{title}</h2>
          <p className="metric-subtitle">{subtitle}</p>
        </div>
        <div className="metric-input-wrap">
          <input
            id={`${id}-input`}
            type="text"
            inputMode="decimal"
            className="metric-number-input"
            value={inputText}
            disabled={isAnswered}
            aria-label={`${title} percentage`}
            onFocus={(e) => e.currentTarget.select()}
            onInput={(e) => onInputChange(e.currentTarget.value)}
            onBlur={onInputBlur}
          />
          <span className="input-suffix">%</span>
        </div>
      </div>

      <div className="slider-block">
        <input
          id={`${id}-slider`}
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={value}
          disabled={isAnswered}
          aria-label={`${title} slider`}
          className={`metric-slider slider-${accent}`}
          style={{ '--slider-progress': `${value}%` } as CSSProperties}
          onInput={(e) => onSliderChange(Number(e.currentTarget.value))}
        />
        <div className="slider-ticks" aria-hidden="true">
          <span>0%</span>
          <span>25%</span>
          <span>50%</span>
          <span>75%</span>
          <span>100%</span>
        </div>
      </div>

      <button
        type="submit"
        className={`btn btn-answer btn-${accent}`}
        disabled={isAnswered || !isValidInput}
      >
        {isAnswered ? 'Answered' : 'Answer'}
      </button>

      {evaluation && (
        <div className={`result-panel ${evaluation.isCorrect ? 'result-pass' : 'result-fail'}`}>
          <div className="result-top">
            <span className="result-verdict">
              {evaluation.isCorrect ? '✓ Correct' : '✕ Incorrect'}
            </span>
            <span className="result-delta">
              {evaluation.diff >= 0 ? '+' : ''}
              {evaluation.diff.toFixed(2)}% (tol ±{evaluation.tolerance}%)
            </span>
          </div>

          <div className="result-numbers">
            <div className="result-stat">
              <span className="result-stat-label">Actual {title}</span>
              <span className="result-stat-value">{evaluation.actual.toFixed(2)}%</span>
            </div>
            <div className="result-stat">
              <span className="result-stat-label">Your Guess</span>
              <span className="result-stat-value">{evaluation.guess.toFixed(1)}%</span>
            </div>
          </div>

          <div className="accuracy-bar-wrap" aria-hidden="true">
            <div className="accuracy-track">
              <div
                className="accuracy-tolerance-band"
                style={{ left: `${bandLeft}%`, width: `${bandWidth}%` }}
              />
              <div
                className="accuracy-marker-actual"
                style={{ left: `${evaluation.actual}%` }}
                title={`Actual: ${evaluation.actual.toFixed(2)}%`}
              />
              <div
                className={`accuracy-marker-guess ${
                  evaluation.isCorrect ? 'guess-pass' : 'guess-fail'
                }`}
                style={{ left: `${evaluation.guess}%` }}
                title={`Guess: ${evaluation.guess.toFixed(1)}%`}
              />
            </div>
            <div className="accuracy-legend">
              <span>
                <i className="dot dot-actual" /> Actual
              </span>
              <span>
                <i className={`dot ${evaluation.isCorrect ? 'dot-pass' : 'dot-fail'}`} /> Guess
              </span>
              <span>
                <i className="dot dot-band" /> ±{evaluation.tolerance}%
              </span>
            </div>
          </div>

          <div className="formula-box">
            <span className="formula-label">{formulaLabel}</span>
            <code className="formula-code">{formula}</code>
          </div>
        </div>
      )}
    </form>
  );
}
