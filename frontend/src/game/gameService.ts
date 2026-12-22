import { MockGameService } from './mockGameService'
import type { GameService } from './types'

// Replace this instance with an HTTP implementation of GameService when the API is ready.
export const gameService: GameService = new MockGameService()
