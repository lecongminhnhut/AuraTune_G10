import { Router } from 'express';
import { createGetSong, getSongLyrics, createListSongs, createStreamSong } from '../controllers/songController.js';

// Group 040 — Music Player: thông tin bài hát và luồng âm thanh.
export function createSongRouter(options={}) {
const router = Router();

router.get('/', createListSongs(options));
router.get('/:id', createGetSong(options));
router.get('/:id/stream', createStreamSong(options));
router.get('/:id/lyrics', getSongLyrics);

return router;
}
export default createSongRouter();
