import { Router } from 'express';
import { createArtistRepository, isArtistId } from '../repositories/artistRepository.js';
import { artistError, getArtistProfile } from '../controllers/artistController.js';
import { authenticateFollowToken } from '../middleware/authMiddleware.js';
import { createFollowArtistRepository } from '../repositories/followArtistRepository.js';
import { createFollowArtistService } from '../services/followArtistService.js';
import { createFollowArtistController } from '../controllers/followArtistController.js';

export function createArtistRouter(repository = createArtistRepository(), followRepository = createFollowArtistRepository()) {
  const router = Router();
  const follow = createFollowArtistController(createFollowArtistService(followRepository));
  router.put('/:id/follow', authenticateFollowToken, follow);
  router.delete('/:id/follow', authenticateFollowToken, follow);
  // Only public GET paths. Do not gate future personal follow DELETE by visibility.
  router.get(['/:id', '/:id/songs', '/:id/albums', '/:id/playlists', '/:id/stats'], async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!isArtistId(req.params.id)) return artistError(res, 400, 'VALIDATION_ERROR', 'Invalid Artist ID');
    try {
      req.publicArtist = await repository.findPublicArtistById(req.params.id);
      if (!req.publicArtist) return artistError(res, 404, 'NOT_FOUND', 'Artist not found');
      return next();
    } catch {
      return artistError(res, 500, 'INTERNAL_ERROR', 'Artist profile temporarily unavailable');
    }
  });
  router.get('/:id', getArtistProfile);
  // Public aggregate for the profile hero; only reached after the visibility gate above.
  router.get('/:id/stats', async (req, res) => {
    try {
      if (Object.keys(req.query).length) return artistError(res, 400, 'VALIDATION_ERROR', 'Invalid request');
      const [followerCount, totalPlays] = await Promise.all([
        repository.countFollowers(req.params.id),
        repository.countPlays?.(req.params.id),
      ]);
      return res.json({ success: true, message: 'Artist stats loaded', data: {
        followerCount, ...(totalPlays === undefined ? {} : { totalPlays }),
      }, error: null });
    } catch {
      return artistError(res, 500, 'INTERNAL_ERROR', 'Artist stats temporarily unavailable');
    }
  });
  for(const section of ['songs','albums','playlists'])router.get(`/:id/${section}`,async(req,res)=>{
    try {
      const keys = Object.keys(req.query);
      const allSongs = section === 'songs' && keys.length === 1 && req.query.all === '1';
      const details = section !== 'songs' && keys.length === 1 && req.query.details === '1';
      if (keys.length && !allSongs && !details) return artistError(res,400,'VALIDATION_ERROR','Invalid request');
      const data=await repository.readContent(req.params.id,section,{ allSongs, details });
      return res.json({success:true,message:'Artist content loaded',data,error:null});
    } catch (error) {
      if (error.notFound) return artistError(res,404,'NOT_FOUND','Artist not found');
      console.error('Artist section read failed:', req.params.id, section, error.cause?.code ?? error.message);
      return artistError(res,500,'INTERNAL_ERROR','Artist content temporarily unavailable');
    }
  });
  router.use((error, req, res, next) => {
    if (error instanceof URIError) {
      res.set('Cache-Control', ['PUT','DELETE'].includes(req.method) ? 'private, no-store' : 'no-store');
      return artistError(res, 400, 'VALIDATION_ERROR', 'Invalid Artist ID');
    }
    return next(error);
  });
  return router;
}

export default createArtistRouter();
