import type { GameService, GameSnapshot, Move, RoundOutcome, RuleEntry } from './types'

const initialMoves: Move[] = [
  { id: 'rock', name: 'Rock' },
  { id: 'paper', name: 'Paper' },
  { id: 'scissors', name: 'Scissors' },
  { id: 'lizard', name: 'Lizard' },
  { id: 'spock', name: 'Spock' },
]

// Fixed scenarios demonstrate every result without calculating game rules or HMACs.
const outcomes: RoundOutcome[][] = [
  ['win', 'loss', 'draw', 'win', 'loss', 'win'],
  ['loss', 'win', 'draw', 'loss', 'win', 'loss'],
]

const commitments = [
  '4c573585ab75290fb36cbe4777855c7f105d0c9f634824b8dc053e71689fc87b',
  '52f7144e2923e52ca1c9fdd27fc056c1ad3d9991d1a4f3c0ff5a8d732d9244e',
  '080a197fb4b9a312b8d051db4080d4e75ef91def5503801b77887fe99e393cbd',
  '90e8157b0cb3c56d8ca883f66b88a27d2219e38c51c61780c8d1e3952e31d51c',
  '7ac221e3de9782c913b64a254b4022f084ee77f6d2b4301d7933b2fb5f4b3270',
  '24075bcb28e89cdc5dc536a3cc725540acb3fa798bf50865a77da6b6ede471f7',
]

const keys = [
  '830d551f75f1b4499881e4c3a90ab8471e970ea577222406b3828f9fa433b0fc',
  '871d65dd4441565eacde192ab3daefc9efc719d52bf1e90303f49e33fe81c2a6f',
]

function wait() {
  return new Promise<void>((resolve) => setTimeout(resolve, 220))
}

function createGame(moves: Move[], index: number): GameSnapshot {
  return {
    id: `demo-match-${index + 1}`,
    moves: moves.map((move) => ({ ...move })),
    targetWins: 3,
    playerScore: 0,
    botScore: 0,
    roundNumber: 1,
    commitment: commitments[index % commitments.length],
    history: [],
    reveal: null,
    winner: null,
  }
}

// These are illustrative relationships for the rules wheel, supplied by the mock service.
function exampleRules(moves: Move[], moveId: string): RuleEntry[] {
  const selectedIndex = moves.findIndex((move) => move.id === moveId)
  if (selectedIndex === -1) throw new Error('Choose a move from the inventory.')

  const orderedMoves = [...moves.slice(selectedIndex), ...moves.slice(0, selectedIndex)]
  const example =
    moves.length === 5
      ? (['loses-to', 'loses-to', 'beats', 'beats'] as const)
      : (['loses-to', 'beats'] as const)

  return orderedMoves.map((move, index) => ({
    move,
    relation: index === 0 ? 'selected' : example[(index - 1) % example.length],
  }))
}

export class MockGameService implements GameService {
  private matchIndex = 0
  private game = createGame(initialMoves, this.matchIndex)

  private checkGame(gameId: string) {
    if (gameId !== this.game.id) throw new Error('This game has ended. Start a new game.')
  }

  async getGame() {
    await wait()
    return this.game
  }

  async startGame(moves: Move[]) {
    if (moves.length < 3 || moves.length % 2 === 0) {
      throw new Error('The inventory needs an odd number of at least three moves.')
    }
    await wait()
    this.matchIndex += 1
    this.game = createGame(moves, this.matchIndex)
    return this.game
  }

  async revealRound(gameId: string, moveId: string) {
    this.checkGame(gameId)
    if (this.game.reveal || this.game.winner) throw new Error('This round is already complete.')
    const playerMove = this.game.moves.find((move) => move.id === moveId)
    if (!playerMove) throw new Error('Choose a move before breaking the seal.')
    await wait()

    const scenario = outcomes[this.matchIndex % outcomes.length]
    const outcome = scenario[(this.game.roundNumber - 1) % scenario.length]
    const relations = exampleRules(this.game.moves, moveId)
    const botMove =
      outcome === 'draw'
        ? playerMove
        : relations.find(({ relation }) => relation === (outcome === 'win' ? 'beats' : 'loses-to'))!
            .move
    const result = {
      number: this.game.roundNumber,
      playerMove,
      botMove,
      outcome,
      commitment: this.game.commitment,
      key: keys[(this.game.roundNumber - 1) % keys.length],
    }
    const playerScore = this.game.playerScore + Number(outcome === 'win')
    const botScore = this.game.botScore + Number(outcome === 'loss')
    this.game = {
      ...this.game,
      playerScore,
      botScore,
      history: [...this.game.history, result],
      reveal: result,
      winner:
        playerScore === this.game.targetWins
          ? 'player'
          : botScore === this.game.targetWins
            ? 'bot'
            : null,
    }
    return this.game
  }

  async nextRound(gameId: string) {
    this.checkGame(gameId)
    if (!this.game.reveal || this.game.winner) throw new Error('A new round is not available yet.')
    await wait()
    this.game = {
      ...this.game,
      roundNumber: this.game.roundNumber + 1,
      commitment: commitments[(this.matchIndex + this.game.roundNumber) % commitments.length],
      reveal: null,
    }
    return this.game
  }

  async verifyRound(gameId: string) {
    this.checkGame(gameId)
    if (!this.game.reveal) throw new Error('Break the seal before checking the commitment.')
    await wait()
    return this.game.roundNumber === 2 ? ('invalid' as const) : ('honest' as const)
  }

  async getRules(gameId: string, moveId: string) {
    this.checkGame(gameId)
    await wait()
    return exampleRules(this.game.moves, moveId)
  }
}
