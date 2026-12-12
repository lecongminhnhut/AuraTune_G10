import { Router } from 'express'
import { createLyricsSearchController } from '../controllers/lyricsSearchController.js'
import { createLyricsSearchRepository } from '../repositories/lyricsSearchRepository.js'

export function createLyricsSearchRouter({ managedMedia = null } = {}) {
  const router = Router()
  const managedMediaReady = typeof managedMedia?.open === 'function'
  router.get('/search/lyrics', createLyricsSearchController({
    repository: createLyricsSearchRepository(undefined, { managedMediaReady }),
    managedMediaReady,
  }))
  return router
}

export default createLyricsSearchRouter()
