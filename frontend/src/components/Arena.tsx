import type { CSSProperties } from 'react'
import { Button, Spinner } from 'react-bootstrap'
import type { GameSnapshot, Move, RoundOutcome, Verification } from '../game/types'

const outcomeLabels: Record<RoundOutcome, string> = {
  win: 'You win',
  loss: 'Bot wins',
  draw: 'Draw',
}

export function ArenaHeader({
  onRules,
  onInventory,
  onNewGame,
  disabled,
  rulesAvailable,
}: {
  onRules: () => void
  onInventory: () => void
  onNewGame: () => void
  disabled: boolean
  rulesAvailable: boolean
}) {
  return (
    <header className="arena-header">
      <div className="brand">
        <p className="eyebrow brand-name">
          <span aria-hidden="true">✦</span> Midnight arena <span aria-hidden="true">✦</span>
        </p>
        <h1>
          First to three<span className="title-dot">.</span>
        </h1>
      </div>
      <nav className="header-actions" aria-label="Game actions">
        <Button
          variant="night"
          onClick={onRules}
          disabled={disabled || !rulesAvailable}
          title={rulesAvailable ? undefined : 'Rules are not available in the current API contract.'}
        >
          Rules wheel
        </Button>
        <Button variant="night" onClick={onInventory} disabled={disabled}>
          Inventory
        </Button>
        <Button variant="parchment" onClick={onNewGame} disabled={disabled}>
          New game <span aria-hidden="true">↗</span>
        </Button>
      </nav>
    </header>
  )
}

export function RoundHistory({ game }: { game: GameSnapshot }) {
  return (
    <aside className="round-history crooked-panel" aria-labelledby="rounds-title">
      <div className="history-heading">
        <h2 id="rounds-title">Rounds</h2>
        <span className="history-count">{String(game.history.length).padStart(2, '0')}</span>
      </div>
      <div className="ornament-divider" aria-hidden="true">
        <span>✦</span>
      </div>
      {game.history.length === 0 ? (
        <div className="empty-history">
          <span className="empty-moon" aria-hidden="true">
            ☾
          </span>
          <p>No rounds yet</p>
          <small>Your results will appear here.</small>
        </div>
      ) : (
        <ol className="history-list">
          {game.history.map((round) => (
            <li className={`history-entry result-${round.outcome}`} key={round.number}>
              <div className="history-entry-heading">
                <span className="round-index">{String(round.number).padStart(2, '0')}</span>
                <strong>{outcomeLabels[round.outcome]}</strong>
                <span className="result-symbol" aria-hidden="true">
                  {round.outcome === 'win' ? '✦' : round.outcome === 'loss' ? '×' : '–'}
                </span>
              </div>
              <span className="history-moves">
                {round.playerMove.name} <i>vs</i> {round.botMove.name}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="history-footer">
        <span aria-hidden="true">✧</span>
        <span>{game.targetWins} wins to claim the match</span>
      </div>
    </aside>
  )
}

function CandleScore({ name, score, target }: { name: string; score: number; target: number }) {
  return (
    <div className="candle-score" aria-label={`${name}: ${score} of ${target} wins`}>
      <div className="score-text">
        <span>{name}</span>
        <small>
          {score} / {target}
        </small>
      </div>
      <div className="candles" aria-hidden="true">
        {Array.from({ length: target }, (_, index) => (
          <span className={`candle${index < score ? ' candle-lit' : ''}`} key={index}>
            <span className="candle-flame" />
            <span className="candle-body" />
          </span>
        ))}
      </div>
    </div>
  )
}

export function Scoreboard({ game }: { game: GameSnapshot }) {
  return (
    <div className="scoreboard">
      <CandleScore name="You" score={game.playerScore} target={game.targetWins} />
      <div className="scoreboard-center">
        <span className="eyebrow">The duel</span>
        <div className="scoreboard-line" aria-hidden="true">
          <span>✦</span>
        </div>
        <span className="score-numbers">
          {game.playerScore} <span>:</span> {game.botScore}
        </span>
      </div>
      <CandleScore name="Bot" score={game.botScore} target={game.targetWins} />
    </div>
  )
}

export function MovePortal({ move, revealed }: { move: Move | undefined; revealed: boolean }) {
  return (
    <section className="duel-card crooked-panel player-card" aria-labelledby="your-move-title">
      <span className="eyebrow card-kicker">Your move</span>
      <h2 id="your-move-title">The portal</h2>
      <div
        className={`portal${move ? ' portal-awake' : ''}${revealed ? ' portal-cast' : ''}`}
        aria-hidden="true"
      >
        <span className="portal-ring portal-ring-outer" />
        <span className="portal-ring portal-ring-inner" />
        <span className="portal-rune portal-rune-one">✦</span>
        <span className="portal-rune portal-rune-two">✧</span>
        <span className="portal-rune portal-rune-three">✦</span>
        <span className="portal-name">{move?.name ?? '?'}</span>
      </div>
      <p className="card-caption" aria-live="polite">
        {revealed && move
          ? `${move.name} has been cast.`
          : move
            ? `${move.name} awaits the reveal.`
            : 'Choose a move below.'}
      </p>
    </section>
  )
}

export function MoonProgress({ game }: { game: GameSnapshot }) {
  const decisiveRounds = game.playerScore + game.botScore
  const total = game.targetWins * 2 - 1
  const progress = game.winner ? 1 : Math.min(decisiveRounds / total, 1)

  return (
    <div
      className="moon-progress"
      aria-label={`Round ${game.roundNumber}. ${decisiveRounds} decisive rounds completed.`}
    >
      <span className="eyebrow moon-label">
        {game.winner ? 'The final moon' : `Round ${String(game.roundNumber).padStart(2, '0')}`}
      </span>
      <div className="moon-orbit" aria-hidden="true">
        <span className="moon-star star-top">✦</span>
        <span className="moon-star star-left">·</span>
        <span className="moon-star star-right">✧</span>
        <div className="moon-disc" style={{ '--moon-progress': progress } as CSSProperties} />
      </div>
      <span className="moon-caption">
        {game.winner ? 'Match complete' : progress === 0 ? 'New moon' : 'Waxing moon'}
      </span>
    </div>
  )
}

export function OpponentCard({
  game,
  canReveal,
  pending,
  onReveal,
  onNext,
  onNewGame,
}: {
  game: GameSnapshot
  canReveal: boolean
  pending: boolean
  onReveal: () => void
  onNext: () => void
  onNewGame: () => void
}) {
  const result = game.reveal

  return (
    <section
      className={`duel-card crooked-panel opponent-card${result ? ' opponent-revealed' : ''}`}
      aria-labelledby="bot-title"
    >
      <span className="eyebrow card-kicker">Opponent</span>
      <h2 id="bot-title">{result ? 'The letter opens' : 'The sealed letter'}</h2>
      {result ? (
        <div className="reveal-content" key={result.number} aria-live="polite">
          <div className={`result-mark result-${result.outcome}`} aria-hidden="true">
            {result.outcome === 'win' ? '✦' : result.outcome === 'loss' ? '✕' : '◇'}
          </div>
          <p className="eyebrow reveal-label">Bot played</p>
          <p className="revealed-move">{result.botMove.name}</p>
          <p className={`round-result result-text-${result.outcome}`}>
            {game.winner
              ? game.winner === 'player'
                ? 'You win the match!'
                : 'Bot wins the match!'
              : outcomeLabels[result.outcome]}
          </p>
          <Button variant="night" onClick={game.winner ? onNewGame : onNext} disabled={pending}>
            {game.winner ? 'Play again' : 'Next round'} <span aria-hidden="true">→</span>
          </Button>
        </div>
      ) : (
        <>
          <div className="letter-illustration">
            <div className="letter-paper" aria-hidden="true">
              <span>HMAC</span>
              <strong>{game.commitment.slice(0, 15)}…</strong>
              <span className="letter-ink-line" />
            </div>
            <div className="envelope">
              <span className="envelope-fold" aria-hidden="true" />
              <span className="envelope-flap" aria-hidden="true" />
              <button
                type="button"
                className={`wax-seal${canReveal ? ' seal-ready' : ''}`}
                disabled={!canReveal || pending}
                aria-label="Break the seal"
                onClick={onReveal}
              >
                <span className="seal-ring" aria-hidden="true">
                  ✦
                </span>
                <span>{pending ? '…' : 'Break'}</span>
                <small>{game.commitment.slice(0, 6)}</small>
              </button>
            </div>
          </div>
          <p className="card-caption" aria-live="polite">
            {canReveal
              ? 'Break the seal to reveal the bot’s move.'
              : 'Pick a move, then break the seal.'}
          </p>
        </>
      )}
    </section>
  )
}

export function MovePicker({
  moves,
  selectedMoveId,
  locked,
  onSelect,
}: {
  moves: Move[]
  selectedMoveId: string | null
  locked: boolean
  onSelect: (id: string) => void
}) {
  return (
    <section className="move-picker" aria-labelledby="choose-title">
      <div className="move-picker-heading">
        <span className="picker-stroke" aria-hidden="true" />
        <h2 id="choose-title">{locked ? 'Your chosen move' : 'Choose your move'}</h2>
        <span className="picker-stroke" aria-hidden="true" />
      </div>
      <div className="move-buttons">
        {moves.map((move) => (
          <Button
            type="button"
            variant="move"
            className={selectedMoveId === move.id ? 'move-selected' : ''}
            aria-pressed={selectedMoveId === move.id}
            disabled={locked}
            onClick={() => onSelect(move.id)}
            key={move.id}
          >
            {selectedMoveId === move.id && (
              <span className="move-selected-star" aria-hidden="true">
                ✦
              </span>
            )}
            <span>{move.name}</span>
          </Button>
        ))}
      </div>
    </section>
  )
}

export function Commitment({
  game,
  isMock,
  verification,
  verifying,
  busy,
  onVerify,
}: {
  game: GameSnapshot
  isMock: boolean
  verification: Verification | null
  verifying: boolean
  busy: boolean
  onVerify: () => void
}) {
  return (
    <section className="commitment-panel" aria-label="Round commitment">
      <div className="commitment-title">
        <span aria-hidden="true">✦</span> <span>Sealed commitment</span>
        {isMock && <small>Demo data</small>}
      </div>
      <dl className="commitment-values">
        <div>
          <dt>HMAC</dt>
          <dd>
            <code>{game.commitment}</code>
          </dd>
        </div>
        {game.reveal && (
          <div>
            <dt>Key</dt>
            <dd>
              <code>{game.reveal.key}</code>
            </dd>
          </div>
        )}
      </dl>
      {game.reveal && (
        <div className="verification-row">
          <Button variant="night" size="sm" disabled={busy || !isMock} onClick={onVerify}>
            {verifying && <Spinner size="sm" animation="border" className="me-2" />}
            {isMock ? (verifying ? 'Checking…' : 'Verify HMAC') : 'Verification unavailable'}
          </Button>
          <span
            className={`verification-result${verification ? ` verification-${verification}` : ''}`}
            role="status"
          >
            {verification === 'honest' ? 'Honest!' : verification === 'invalid' ? 'Mismatch!' : ''}
          </span>
        </div>
      )}
    </section>
  )
}
