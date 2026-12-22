export interface Move {
  id: string
  name: string
}

export type RoundOutcome = 'win' | 'loss' | 'draw'
export type Verification = 'honest' | 'invalid'
export type RuleRelation = 'selected' | 'beats' | 'loses-to'

export interface RoundResult {
  number: number
  playerMove: Move
  botMove: Move
  outcome: RoundOutcome
  commitment: string
  key: string
}

export interface GameSnapshot {
  id: string
  moves: Move[]
  targetWins: number
  playerScore: number
  botScore: number
  roundNumber: number
  commitment: string
  history: RoundResult[]
  reveal: RoundResult | null
  winner: 'player' | 'bot' | null
}

export interface RuleEntry {
  move: Move
  relation: RuleRelation
}

export interface GameService {
  getGame(): Promise<GameSnapshot>
  startGame(moves: Move[]): Promise<GameSnapshot>
  revealRound(gameId: string, moveId: string): Promise<GameSnapshot>
  nextRound(gameId: string): Promise<GameSnapshot>
  verifyRound(gameId: string): Promise<Verification>
  getRules(gameId: string, moveId: string): Promise<RuleEntry[]>
}
