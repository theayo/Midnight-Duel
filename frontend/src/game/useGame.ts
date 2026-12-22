import { useEffect, useState } from 'react'
import { gameService } from './gameService'
import type { GameSnapshot, Move, Verification } from './types'

type PendingAction = 'start' | 'reveal' | 'next' | 'verify' | null

export function useGame() {
  const [game, setGame] = useState<GameSnapshot | null>(null)
  const [selectedMoveId, setSelectedMoveId] = useState<string | null>(null)
  const [verification, setVerification] = useState<Verification | null>(null)
  const [pending, setPending] = useState<PendingAction>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    gameService
      .getGame()
      .then((snapshot) => {
        if (!cancelled) setGame(snapshot)
      })
      .catch((failure: unknown) => {
        if (!cancelled)
          setError(failure instanceof Error ? failure.message : 'Unable to load the arena.')
      })
    return () => {
      cancelled = true
    }
  }, [loadAttempt])

  function retryLoad() {
    setError(null)
    setLoadAttempt((attempt) => attempt + 1)
  }

  async function updateGame(
    action: Exclude<PendingAction, 'verify' | null>,
    request: () => Promise<GameSnapshot>,
  ) {
    setPending(action)
    setError(null)
    try {
      const snapshot = await request()
      setGame(snapshot)
      setVerification(null)
      if (action !== 'reveal') setSelectedMoveId(null)
      return true
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'The arena could not complete the request.',
      )
      return false
    } finally {
      setPending(null)
    }
  }

  function selectMove(moveId: string) {
    if (game && !game.reveal && !pending) setSelectedMoveId(moveId)
  }

  function startGame(moves: Move[]) {
    return updateGame('start', () => gameService.startGame(moves))
  }

  function revealRound() {
    if (!game || !selectedMoveId || pending || game.reveal) return
    return updateGame('reveal', () => gameService.revealRound(game.id, selectedMoveId))
  }

  function nextRound() {
    if (!game || !game.reveal || game.winner || pending) return
    return updateGame('next', () => gameService.nextRound(game.id))
  }

  async function verifyRound() {
    if (!game?.reveal || pending) return
    setPending('verify')
    setError(null)
    try {
      setVerification(await gameService.verifyRound(game.id))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The commitment could not be checked.')
    } finally {
      setPending(null)
    }
  }

  return {
    game,
    selectedMoveId,
    verification,
    pending,
    error,
    retryLoad,
    clearError: () => setError(null),
    selectMove,
    startGame,
    revealRound,
    nextRound,
    verifyRound,
  }
}
