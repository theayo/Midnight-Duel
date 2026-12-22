import { useEffect, useState } from 'react'
import { Alert, Button, Modal, Spinner } from 'react-bootstrap'
import { gameService } from '../game/gameService'
import type { GameSnapshot, RuleEntry } from '../game/types'

const relationLabels = {
  selected: 'Selected move',
  beats: 'You beat it',
  'loses-to': 'It beats you',
}

export function RulesModal({
  game,
  selectedMoveId,
  onClose,
}: {
  game: GameSnapshot
  selectedMoveId: string | null
  onClose: () => void
}) {
  const [focusId, setFocusId] = useState(selectedMoveId ?? game.moves[0].id)
  const [response, setResponse] = useState<{
    focusId: string
    entries: RuleEntry[]
    error?: string
  } | null>(null)
  const focus = game.moves.find((move) => move.id === focusId) ?? game.moves[0]
  const loading = response?.focusId !== focus.id
  const rules = response?.entries ?? []
  const error = loading ? null : response?.error

  useEffect(() => {
    let cancelled = false
    gameService
      .getRules(game.id, focus.id)
      .then((entries) => {
        if (!cancelled) setResponse({ focusId: focus.id, entries })
      })
      .catch((failure: unknown) => {
        if (!cancelled)
          setResponse({
            focusId: focus.id,
            entries: [],
            error: failure instanceof Error ? failure.message : 'Rules could not be loaded.',
          })
      })
    return () => {
      cancelled = true
    }
  }, [game.id, focus.id])

  return (
    <Modal
      show
      onHide={onClose}
      centered
      size="lg"
      dialogClassName="gothic-dialog"
      contentClassName="gothic-modal"
      aria-labelledby="rules-modal-title"
    >
      <Modal.Header closeButton closeVariant="white">
        <div>
          <p className="eyebrow modal-eyebrow">The rules wheel</p>
          <Modal.Title as="h2" id="rules-modal-title">{focus.name} against the rest</Modal.Title>
        </div>
      </Modal.Header>
      <Modal.Body>
        <p className="modal-description">Select a move to see which moves it beats and which defeat it.</p>
        <div className="rules-legend" aria-label="Rules legend">
          <span>
            <i className="legend-dot relation-beats" /> You beat it
          </span>
          <span>
            <i className="legend-dot relation-loses-to" /> It beats you
          </span>
          <span>
            <i className="legend-dot relation-selected" /> Selected
          </span>
        </div>
        {error && <Alert variant="danger">{error}</Alert>}
        {loading && rules.length === 0 ? (
          <div className="rules-loading">
            <Spinner animation="border" role="status" />
            <span>Reading the wheel…</span>
          </div>
        ) : (
          <div
            className={`rules-wheel${rules.length > 9 ? ' rules-wheel-list' : ''}${loading ? ' rules-wheel-loading' : ''}`}
          >
            {rules.length <= 9 && (
              <div className="wheel-center" aria-hidden="true">
                <span>✧</span>
                <span>✦</span>
                <span>✧</span>
              </div>
            )}
            {rules.map(({ move, relation }, index) => {
              const angle = -Math.PI / 2 + (index * 2 * Math.PI) / rules.length
              const position =
                rules.length > 9
                  ? undefined
                  : {
                      left: `${50 + 36 * Math.cos(angle)}%`,
                      top: `${50 + 36 * Math.sin(angle)}%`,
                    }
              return (
                <button
                  type="button"
                  key={move.id}
                  style={position}
                  className={`wheel-node relation-${relation}`}
                  aria-label={`${move.name}: ${relationLabels[relation]}`}
                  aria-pressed={move.id === focus.id}
                  onClick={() => setFocusId(move.id)}
                >
                  {move.name}
                </button>
              )
            })}
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="night" onClick={onClose}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
