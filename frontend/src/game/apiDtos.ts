export interface CreateGameRequest {
  moves: string[]
}

export interface MakeMoveRequest {
  moveIndex: number
}

export interface RoundCommitmentResponse {
  gameId: string
  roundId: string
  roundNumber: number
  hmac: string
}

export interface MakeMoveResponse {
  roundId: string
  playerMove: string
  computerMove: string
  hmac: string
  secretKey: string
  roundResult: string
  playerScore: number
  computerScore: number
  gameStatus: string
  gameResult: string | null
}
