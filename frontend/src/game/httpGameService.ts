import { initialMoves, targetWins } from './defaultGame.ts'
import type {
  CreateGameRequest,
  MakeMoveRequest,
  MakeMoveResponse,
  RoundCommitmentResponse,
} from './apiDtos'
import type {
  GameService,
  GameSnapshot,
  Move,
  RoundOutcome,
  RoundResult,
  RuleEntry,
  Verification,
} from './types'

interface Session {
  game: GameSnapshot
  roundId: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function readCommitment(value: unknown): RoundCommitmentResponse {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.gameId) ||
    !isNonEmptyString(value.roundId) ||
    !isNonNegativeInteger(value.roundNumber) ||
    !isNonEmptyString(value.hmac)
  ) {
    throw new Error('The game API returned an invalid round commitment.')
  }

  return {
    gameId: value.gameId,
    roundId: value.roundId,
    roundNumber: value.roundNumber,
    hmac: value.hmac,
  }
}

function readMoveResult(value: unknown): MakeMoveResponse {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.roundId) ||
    !isNonEmptyString(value.playerMove) ||
    !isNonEmptyString(value.computerMove) ||
    !isNonEmptyString(value.hmac) ||
    !isNonEmptyString(value.secretKey) ||
    !isNonEmptyString(value.roundResult) ||
    !isNonNegativeInteger(value.playerScore) ||
    !isNonNegativeInteger(value.computerScore) ||
    !isNonEmptyString(value.gameStatus) ||
    !(value.gameResult === null || isNonEmptyString(value.gameResult))
  ) {
    throw new Error('The game API returned an invalid move result.')
  }

  return {
    roundId: value.roundId,
    playerMove: value.playerMove,
    computerMove: value.computerMove,
    hmac: value.hmac,
    secretKey: value.secretKey,
    roundResult: value.roundResult,
    playerScore: value.playerScore,
    computerScore: value.computerScore,
    gameStatus: value.gameStatus,
    gameResult: value.gameResult,
  }
}

// The API currently declares result values as strings. Keep their translation here.
function parseOutcome(result: string): RoundOutcome {
  switch (result.trim().toLowerCase().replace(/[\s_-]/g, '')) {
    case 'win':
    case 'player':
    case 'playerwin':
    case 'playerwins':
    case 'playerwon':
      return 'win'
    case 'loss':
    case 'computer':
    case 'computerwin':
    case 'computerwins':
    case 'computerwon':
    case 'bot':
    case 'botwins':
      return 'loss'
    case 'draw':
    case 'tie':
      return 'draw'
    default:
      throw new Error(`Unknown game API result: ${result}`)
  }
}

function parseWinner(result: string | null): GameSnapshot['winner'] {
  if (result === null) return null
  const outcome = parseOutcome(result)
  if (outcome === 'draw') throw new Error('The game API returned an unexpected match draw.')
  return outcome === 'win' ? 'player' : 'bot'
}

export class HttpGameService implements GameService {
  private session: Session | null = null
  private initialRequest: Promise<GameSnapshot> | null = null
  private pending = false
  private readonly gamesUrl: string

  constructor(gamesUrl = '/api/games') {
    this.gamesUrl = gamesUrl.replace(/\/$/, '')
  }

  private async post(path: string, body?: CreateGameRequest | MakeMoveRequest): Promise<unknown> {
    let response: Response
    try {
      response = await fetch(`${this.gamesUrl}${path}`, {
        method: 'POST',
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      throw new Error('Unable to reach the game API.')
    }

    let data: unknown
    try {
      data = await response.json()
    } catch {
      if (response.ok) throw new Error('The game API returned an empty or invalid JSON response.')
    }

    if (!response.ok) {
      if (isRecord(data)) {
        if (isNonEmptyString(data.detail)) throw new Error(data.detail)
        if (isNonEmptyString(data.title)) throw new Error(data.title)
      }
      throw new Error(`The game API request failed (HTTP ${response.status}).`)
    }

    return data
  }

  private requireSession(gameId: string): Session {
    if (!this.session || this.session.game.id !== gameId) {
      throw new Error('This game is no longer active. Start a new game.')
    }
    return this.session
  }

  private async updateSession(request: () => Promise<Session>): Promise<GameSnapshot> {
    if (this.pending) throw new Error('A game request is already in progress.')
    this.pending = true
    try {
      const session = await request()
      this.session = session
      return session.game
    } finally {
      this.pending = false
    }
  }

  getGame(): Promise<GameSnapshot> {
    if (this.session) return Promise.resolve(this.session.game)

    // The controller has no GET endpoint. Initialize one game, even under React StrictMode.
    if (!this.initialRequest) {
      this.initialRequest = this.startGame(initialMoves).finally(() => {
        this.initialRequest = null
      })
    }

    return this.initialRequest
  }

  startGame(moves: Move[]): Promise<GameSnapshot> {
    const inventory = moves.map((move) => ({ ...move }))

    return this.updateSession(async () => {
      const response = readCommitment(
        await this.post('', { moves: inventory.map((move) => move.name) }),
      )

      return {
        roundId: response.roundId,
        game: {
          id: response.gameId,
          moves: inventory,
          targetWins,
          playerScore: 0,
          botScore: 0,
          roundNumber: response.roundNumber,
          commitment: response.hmac,
          history: [],
          reveal: null,
          winner: null,
        },
      }
    })
  }

  async revealRound(gameId: string, moveId: string): Promise<GameSnapshot> {
    return this.updateSession(async () => {
      const { game, roundId } = this.requireSession(gameId)
      if (game.reveal || game.winner) throw new Error('This round is already complete.')

      const moveIndex = game.moves.findIndex((move) => move.id === moveId)
      if (moveIndex === -1) throw new Error('Choose a move from the inventory.')

      const response = readMoveResult(
        await this.post(
          `/${encodeURIComponent(gameId)}/rounds/${encodeURIComponent(roundId)}/move`,
          { moveIndex },
        ),
      )

      if (response.roundId !== roundId) {
        throw new Error('The game API returned a result for a different round.')
      }

      const playerMove = game.moves[moveIndex]
      const botMove = game.moves.find((move) => move.name === response.computerMove)

      if (playerMove.name !== response.playerMove || !botMove) {
        throw new Error('The game API returned a move that does not match the inventory.')
      }

      const result: RoundResult = {
        number: game.roundNumber,
        playerMove,
        botMove,
        outcome: parseOutcome(response.roundResult),
        commitment: response.hmac,
        key: response.secretKey,
      }

      return {
        roundId,
        game: {
          ...game,
          playerScore: response.playerScore,
          botScore: response.computerScore,
          history: [...game.history, result],
          reveal: result,
          winner: parseWinner(response.gameResult),
        },
      }
    })
  }

  async nextRound(gameId: string): Promise<GameSnapshot> {
    return this.updateSession(async () => {
      const { game, roundId } = this.requireSession(gameId)
      if (!game.reveal || game.winner) throw new Error('A new round is not available yet.')

      const response = readCommitment(await this.post(`/${encodeURIComponent(gameId)}/rounds`))

      if (
        response.gameId !== game.id ||
        response.roundId === roundId ||
        response.roundNumber <= game.roundNumber
      ) {
        throw new Error('The game API returned an invalid next round.')
      }

      return {
        roundId: response.roundId,
        game: {
          ...game,
          roundNumber: response.roundNumber,
          commitment: response.hmac,
          reveal: null,
        },
      }
    })
  }

  async verifyRound(gameId: string): Promise<Verification> {
    const { game } = this.requireSession(gameId)
    const reveal = game.reveal
    if (!reveal) throw new Error('Break the seal before checking the commitment.')

    if (!/^[0-9a-f]{64}$/.test(reveal.key) || reveal.commitment !== game.commitment) {
      return 'invalid'
    }
    if (!globalThis.crypto?.subtle) {
      throw new Error('HMAC verification requires HTTPS or localhost.')
    }

    const keyBytes = Uint8Array.from(reveal.key.match(/../g)!, (byte) => Number.parseInt(byte, 16))
    const key = await crypto.subtle.importKey(
      'raw',
      keyBytes,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    )
    const signature = await crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(reveal.botMove.name),
    )
    const hmac = Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('')

    return hmac === game.commitment ? 'honest' : 'invalid'
  }

  async getRules(gameId: string, moveId: string): Promise<RuleEntry[]> {
    const { game } = this.requireSession(gameId)
    const selectedIndex = game.moves.findIndex((move) => move.id === moveId)
    if (selectedIndex === -1) throw new Error('Choose a move from the inventory.')

    const orderedMoves = [...game.moves.slice(selectedIndex), ...game.moves.slice(0, selectedIndex)]
    const half = Math.floor(orderedMoves.length / 2)

    return orderedMoves.map((move, index) => ({
      move,
      relation: index === 0 ? 'selected' : index <= half ? 'loses-to' : 'beats',
    }))
  }
}
