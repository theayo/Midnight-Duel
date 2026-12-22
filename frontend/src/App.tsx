import { useState } from 'react'
import { Alert, Button, Col, Container, Row, Spinner } from 'react-bootstrap'
import {
  ArenaHeader,
  Commitment,
  MoonProgress,
  MovePicker,
  MovePortal,
  OpponentCard,
  RoundHistory,
  Scoreboard,
} from './components/Arena'
import { InventoryModal } from './components/InventoryModal'
import { RulesModal } from './components/RulesModal'
import { isMockGame } from './game/gameService'
import { useGame } from './game/useGame'
import './theme.css'

function App() {
  const [modal, setModal] = useState<'rules' | 'inventory' | null>(null)
  const {
    game,
    selectedMoveId,
    verification,
    pending,
    error,
    retryLoad,
    clearError,
    selectMove,
    startGame,
    revealRound,
    nextRound,
    verifyRound,
  } = useGame()
  const selectedMove =
    game?.reveal?.playerMove ?? game?.moves.find((move) => move.id === selectedMoveId)
  const activeMoveId = game?.reveal?.playerMove.id ?? selectedMoveId
  const busy = pending !== null

  function newGame() {
    if (game && !busy) void startGame(game.moves)
  }

  return (
    <main className="midnight-arena">
      <Container fluid className="arena-container">
        <ArenaHeader
          onRules={() => setModal('rules')}
          onInventory={() => setModal('inventory')}
          onNewGame={newGame}
          disabled={!game || busy}
          rulesAvailable={isMockGame}
        />
        {error && (
          <Alert variant="danger" dismissible={game !== null} onClose={clearError} className="arena-error">
            {error}
            {!game && (
              <Button variant="night" className="ms-3" onClick={retryLoad}>
                Retry
              </Button>
            )}
          </Alert>
        )}
        {game ? (
          <Row className="arena-layout g-4">
            <Col xs={12} lg={3} xl={2} className="history-column order-2 order-lg-1">
              <RoundHistory game={game} />
            </Col>
            <Col xs={12} lg={9} xl={10} className="duel-column order-1 order-lg-2">
              <section className="duel" aria-label="Game arena">
                <Scoreboard game={game} />
                <div className="duel-grid">
                  <MovePortal move={selectedMove} revealed={game.reveal !== null} />
                  <MovePicker
                    moves={game.moves}
                    selectedMoveId={activeMoveId}
                    locked={game.reveal !== null || busy}
                    onSelect={selectMove}
                  />
                  <MoonProgress game={game} />
                  <OpponentCard
                    game={game}
                    canReveal={selectedMoveId !== null}
                    pending={busy}
                    onReveal={() => void revealRound()}
                    onNext={() => void nextRound()}
                    onNewGame={newGame}
                  />
                </div>
                <Commitment
                  game={game}
                  isMock={isMockGame}
                  verification={verification}
                  verifying={pending === 'verify'}
                  busy={busy}
                  onVerify={() => void verifyRound()}
                />
              </section>
            </Col>
          </Row>
        ) : (
          !error && (
            <div className="arena-loading" role="status">
              <Spinner animation="border" />
              <span>Opening the arena…</span>
            </div>
          )
        )}
        <footer className="arena-footer">
          <span aria-hidden="true">✧</span>
          <span>Midnight arena · {isMockGame ? 'Mock game session' : 'API game session'}</span>
          <span aria-hidden="true">✧</span>
        </footer>
      </Container>
      {game && modal === 'rules' && (
        <RulesModal game={game} selectedMoveId={activeMoveId} onClose={() => setModal(null)} />
      )}
      {game && modal === 'inventory' && (
        <InventoryModal
          initialMoves={game.moves}
          saving={pending === 'start'}
          onSave={startGame}
          onClose={() => setModal(null)}
        />
      )}
    </main>
  )
}

export default App
