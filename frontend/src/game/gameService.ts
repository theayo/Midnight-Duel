import { MockGameService } from './mockGameService'
import { HttpGameService } from './httpGameService'
import type { GameService } from './types'

export const isMockGame = import.meta.env.VITE_GAME_SERVICE === 'mock'

export const gameService: GameService = isMockGame ? new MockGameService() : new HttpGameService()
