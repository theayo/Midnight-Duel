import type { Move } from './types'

export const initialMoves: Move[] = [
  { id: 'rock', name: 'Rock' },
  { id: 'paper', name: 'Paper' },
  { id: 'scissors', name: 'Scissors' },
  { id: 'lizard', name: 'Lizard' },
  { id: 'spock', name: 'Spock' },
]

export const targetWins = 3
